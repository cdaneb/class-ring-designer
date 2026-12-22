import * as T from 'three'

// Capture the actual silhouette from above when the product changes.
// Samples from successively softer mip levels approximate an area light.
// The texture stays fixed to the support plane during orbit and zoom.
export function accessoryShadow(renderer: T.WebGLRenderer) {
  const target = new T.WebGLRenderTarget(512, 512, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const camera = new T.OrthographicCamera(-22, 22, 22, -22, 0.1, 90)
  camera.position.set(0, 40, 0)
  camera.up.set(0, 0, -1)
  camera.lookAt(0, 0, 0)
  const mask = new T.MeshBasicMaterial({ side: T.DoubleSide })
  const plane = new T.Mesh(
    new T.PlaneGeometry(44, 44),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { silhouette: { value: target.texture }, height: { value: 0 } },
      vertexShader: `
    varying vec2 coord;
    void main(){
     coord=uv;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
      fragmentShader: `
    uniform sampler2D silhouette;
    uniform float height;
    varying vec2 coord;
    float layer(vec2 uv,float bias){
      vec2 off=vec2(.55,0.)*exp2(bias)/512.;
      return .25*(textureLod(silhouette,uv+off.xy,bias).a+textureLod(silhouette,uv-off.xy,bias).a
           +textureLod(silhouette,uv+off.yx,bias).a+textureLod(silhouette,uv-off.yx,bias).a);
    }
    void main(){
      vec2 p=coord+vec2(.005,.01);
      float shade=.24*layer(p,2.95+height)+.24*layer(p+vec2(.006,.007),4.5+.75*height)+.2*layer(p,5.65);
      shade*=1.-.22*height;
      gl_FragColor=vec4(.19,.13,.06,shade);
    }`,
    }),
  )
  plane.rotation.x = -Math.PI / 2
  plane.visible = false
  function bake(scene: T.Scene, product: T.Group) {
    plane.visible = false
    const bounds = new T.Box3().setFromObject(product, true)
    plane.position.y = bounds.min.y - 0.055
    plane.material.uniforms.height.value = T.MathUtils.clamp(
      (bounds.max.y - bounds.min.y - 4) * 0.15,
      0,
      1.65,
    )
    const previousTarget = renderer.getRenderTarget()
    const previousOverride = scene.overrideMaterial
    try {
      scene.overrideMaterial = mask
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
    } finally {
      renderer.setRenderTarget(previousTarget)
      scene.overrideMaterial = previousOverride
    }
  }
  return {
    plane,
    bake,
    dispose() {
      target.dispose()
      mask.dispose()
    },
  }
}

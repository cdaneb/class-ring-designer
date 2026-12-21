export const lighting = ['Studio', 'Daylight', 'Warm'] as const
export type Light = (typeof lighting)[number]

export const views = ['Perspective', 'Top', 'Class', 'Academy', 'Inside', 'Palm'] as const
export type Shot = (typeof views)[number]

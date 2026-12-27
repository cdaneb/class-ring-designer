import { Dialog } from './Dialog'
import { contact, guide } from './guide'

export function ContactLines() {
  return (
    <ul>
      <li>
        <a href={'mailto:' + contact.email}>{contact.email}</a>
      </li>
      <li>
        <a href={'tel:+1' + contact.phone.replaceAll('.', '')}>{contact.phone}</a> · {contact.hours}
      </li>
      <li>
        <a href={'https://' + contact.site.toLowerCase()} target="_blank" rel="noreferrer">
          {contact.site}
        </a>
      </li>
    </ul>
  )
}
export function GuideDialog({ close }: { close: () => void }) {
  return (
    <Dialog title="Catalog guide" close={close} className="guide">
      {guide.map((g) => (
        <section key={g.title}>
          <h3>
            {g.title} <small>{g.page}</small>
          </h3>
          <ul>
            {g.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <section>
        <h3>
          Contact Herff Jones <small>Back cover</small>
        </h3>
        <ContactLines />
      </section>
      <p>Summarized from the Herff Jones Class of 2028 catalog. Confirm terms with Herff Jones.</p>
    </Dialog>
  )
}

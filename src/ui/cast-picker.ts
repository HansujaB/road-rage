import { castNames, type Lead } from '../contracts'

export function castPicker(selected: Lead) {
  const option = (lead: Lead) => `<label>
    <input type="radio" name="shift-lead" value="${lead}" data-focus="lead-${lead}" ${selected === lead ? 'checked' : ''}>
    <span>${castNames[lead]}</span>
  </label>`
  return `<fieldset class="cast-picker"><legend>Play as</legend>${option('lucia')}${option('jason')}</fieldset>`
}

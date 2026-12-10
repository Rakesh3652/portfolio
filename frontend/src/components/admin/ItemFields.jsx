import { useId } from 'react'
import { FIELDS } from '../../lib/itemSchema'
import { inputClass } from './styles'

const WIDE_TYPES = new Set(['textarea', 'lines'])

export default function ItemFields({ kind, values, onChange, disabled = false }) {
  const prefix = useId()

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {FIELDS[kind].map((field) => {
        const id = `${prefix}-${field.name}`
        const common = {
          id,
          disabled,
          className: inputClass,
          placeholder: field.placeholder,
          value: values[field.name] ?? '',
          onChange: (event) => onChange({ ...values, [field.name]: event.target.value }),
        }

        let control
        if (WIDE_TYPES.has(field.type)) {
          control = <textarea rows={field.rows ?? 3} {...common} />
        } else if (field.type === 'select') {
          control = (
            <select {...common}>
              {field.options.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          )
        } else {
          const type = field.type === 'url' || field.type === 'month' ? field.type : 'text'
          control = <input type={type} {...common} />
        }

        return (
          <div key={field.name} className={WIDE_TYPES.has(field.type) || kind === 'note' ? 'sm:col-span-2' : ''}>
            <label htmlFor={id} className="mb-1 block text-xs text-slate-400">
              {field.label}
              {field.optional && <span className="text-slate-500"> · optional</span>}
            </label>
            {control}
          </div>
        )
      })}
    </div>
  )
}
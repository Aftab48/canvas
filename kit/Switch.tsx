import type { ReactNode } from 'react'

export interface SwitchProps {
  /** The thing it controls, or a statement that is true when it is on. It can start with a <Balloon>. */
  label: ReactNode
  on: boolean
  onChange: (on: boolean) => void
}

/** One setting that is on or off. */
export const Switch = ({ label, on, onChange }: SwitchProps) => (
  <label className="switch">
    <span>{label}</span>
    <input type="checkbox" role="switch" checked={on} onChange={(event) => onChange(event.target.checked)} />
  </label>
)

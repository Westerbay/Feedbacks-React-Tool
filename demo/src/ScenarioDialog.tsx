import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { ScenarioValues, type Scenario } from './ScenarioForm'

type Props = { scenario: Scenario; onCancel: () => void; onConfirm: () => void }

export function ScenarioDialog({ scenario, onCancel, onConfirm }: Props) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [])
  return (
    <div className="dialog-overlay">
      <section role="dialog" aria-labelledby="review-title" className="scenario-dialog" data-feedback-capture
        onKeyDown={(event) => { if (event.key === 'Escape') onCancel() }}>
        <div className="dialog-header">
          <h2 id="review-title" tabIndex={-1} ref={title}>Récapitulatif du test</h2>
          <button type="button" className="close-dialog" aria-label="Fermer le récapitulatif" onClick={onCancel}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <ScenarioValues scenario={scenario} />
        <div className="dialog-actions">
          <button type="button" className="control secondary" onClick={onCancel}>Retour</button>
          <button type="button" className="control primary" data-feedback-id="scenario.confirm" onClick={onConfirm}>Valider le scénario</button>
        </div>
      </section>
    </div>
  )
}

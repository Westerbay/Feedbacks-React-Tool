import { useState, type FormEvent, type RefObject } from 'react'
import { ArrowRight, CheckCircle2, ChevronDown } from 'lucide-react'

export type Scenario = { name: string; environment: string; device: string; keyboard: boolean }
const initial: Scenario = { name: 'Navigation principale', environment: 'Local', device: 'Ordinateur', keyboard: false }

export function ScenarioValues({ scenario }: { scenario: Scenario }) {
  return (
    <dl className="scenario-values">
      <div data-feedback-redact><dt>Scénario</dt><dd>{scenario.name}</dd></div>
      <div><dt>Environnement</dt><dd>{scenario.environment}</dd></div>
      <div><dt>Appareil</dt><dd>{scenario.device}</dd></div>
      <div><dt>Saisie au clavier</dt><dd>{scenario.keyboard ? 'Oui' : 'Non'}</dd></div>
    </dl>
  )
}

type Props = {
  onReview: (scenario: Scenario) => void
  onRestart: () => void
  confirmed: boolean
  reviewTrigger: RefObject<HTMLButtonElement | null>
  confirmation: RefObject<HTMLParagraphElement | null>
}

export function ScenarioForm({ onReview, onRestart, confirmed, reviewTrigger, confirmation }: Props) {
  const [scenario, setScenario] = useState(initial)

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onReview(scenario)
  }

  return (
    <section className="form-example" id="formulaire" aria-labelledby="form-title" tabIndex={-1}>
      <header className="form-intro">
        <h2 id="form-title">Formulaire de test</h2>
        <p>Modifiez les champs ou ouvrez le récapitulatif pour essayer le widget dans une fenêtre de dialogue.</p>
      </header>
      <form className="scenario-form" onSubmit={review} aria-label="Scénario de test" data-ui>
        <section className="fields" aria-labelledby="fields-title" data-feedback-capture>
          <h3 id="fields-title">Paramètres</h3>
          <fieldset disabled={confirmed}>
            <label className="field first-field">
              Nom du scénario
              <input name="name" value={scenario.name} required data-feedback-id="scenario.name"
                onChange={(event) => setScenario({ ...scenario, name: event.currentTarget.value })} />
            </label>
            <label className="field">
              Environnement
              <span className="select-control">
                <select value={scenario.environment} data-feedback-id="scenario.environment"
                  onChange={(event) => setScenario({ ...scenario, environment: event.currentTarget.value })}>
                  <option>Local</option><option>Recette</option><option>Préproduction</option>
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </span>
            </label>
            <fieldset className="device-options">
              <legend>Appareil</legend>
              {['Ordinateur', 'Téléphone'].map((device) => (
                <label key={device}>
                  <input type="radio" name="device" value={device} checked={scenario.device === device}
                    onChange={() => setScenario({ ...scenario, device })} />{device}
                </label>
              ))}
            </fieldset>
            <label className="keyboard-option" data-feedback-id="scenario.keyboard">
              <input type="checkbox" checked={scenario.keyboard}
                onChange={(event) => setScenario({ ...scenario, keyboard: event.currentTarget.checked })} />
              Saisie au clavier
            </label>
          </fieldset>
        </section>
        <section className="summary" aria-labelledby="summary-title" data-feedback-capture>
          <h3 id="summary-title">Aperçu</h3>
          <ScenarioValues scenario={scenario} />
          {confirmed ? (
            <div className="scenario-success">
              <p ref={confirmation} tabIndex={-1}><CheckCircle2 size={17} aria-hidden="true" /> Scénario validé</p>
              <button type="button" className="control secondary" onClick={onRestart}>Réinitialiser</button>
            </div>
          ) : (
            <button type="submit" className="control primary" ref={reviewTrigger} data-feedback-id="scenario.review">
              Ouvrir le récapitulatif <ArrowRight size={17} aria-hidden="true" />
            </button>
          )}
        </section>
      </form>
    </section>
  )
}

import { useState, type FormEvent, type RefObject } from 'react'
import { ArrowRight, CheckCircle2, ChevronDown } from 'lucide-react'

export type Scenario = { name: string; environment: string; device: string; keyboard: boolean }
const initial: Scenario = { name: 'Main navigation', environment: 'Local', device: 'Desktop', keyboard: false }

export function ScenarioValues({ scenario }: { scenario: Scenario }) {
  return (
    <dl className="scenario-values">
      <div data-feedback-redact><dt>Scenario</dt><dd>{scenario.name}</dd></div>
      <div><dt>Environment</dt><dd>{scenario.environment}</dd></div>
      <div><dt>Device</dt><dd>{scenario.device}</dd></div>
      <div><dt>Keyboard input</dt><dd>{scenario.keyboard ? 'Yes' : 'No'}</dd></div>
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
        <h2 id="form-title">Test form</h2>
        <p>Edit the fields or open the summary to try the widget inside a dialog.</p>
      </header>
      <form className="scenario-form" onSubmit={review} aria-label="Test scenario" data-ui>
        <section className="fields" aria-labelledby="fields-title" data-feedback-capture>
          <h3 id="fields-title">Settings</h3>
          <fieldset disabled={confirmed}>
            <label className="field first-field">
              Scenario name
              <input name="name" value={scenario.name} required data-feedback-id="scenario.name"
                onChange={(event) => setScenario({ ...scenario, name: event.currentTarget.value })} />
            </label>
            <label className="field">
              Environment
              <span className="select-control">
                <select value={scenario.environment} data-feedback-id="scenario.environment"
                  onChange={(event) => setScenario({ ...scenario, environment: event.currentTarget.value })}>
                  <option>Local</option><option>QA</option><option>Staging</option>
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </span>
            </label>
            <fieldset className="device-options">
              <legend>Device</legend>
              {['Desktop', 'Phone'].map((device) => (
                <label key={device}>
                  <input type="radio" name="device" value={device} checked={scenario.device === device}
                    onChange={() => setScenario({ ...scenario, device })} />{device}
                </label>
              ))}
            </fieldset>
            <label className="keyboard-option" data-feedback-id="scenario.keyboard">
              <input type="checkbox" checked={scenario.keyboard}
                onChange={(event) => setScenario({ ...scenario, keyboard: event.currentTarget.checked })} />
              Keyboard input
            </label>
          </fieldset>
        </section>
        <section className="summary" aria-labelledby="summary-title" data-feedback-capture>
          <h3 id="summary-title">Preview</h3>
          <ScenarioValues scenario={scenario} />
          {confirmed ? (
            <div className="scenario-success">
              <p ref={confirmation} tabIndex={-1}><CheckCircle2 size={17} aria-hidden="true" /> Scenario confirmed</p>
              <button type="button" className="control secondary" onClick={onRestart}>Reset</button>
            </div>
          ) : (
            <button type="submit" className="control primary" ref={reviewTrigger} data-feedback-id="scenario.review">
              Open summary <ArrowRight size={17} aria-hidden="true" />
            </button>
          )}
        </section>
      </form>
    </section>
  )
}

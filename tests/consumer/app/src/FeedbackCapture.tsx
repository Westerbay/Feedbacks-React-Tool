import { useScreenshotUrl } from './useScreenshotUrl'

export function FeedbackCapture({ message, screenshot }: { message: string; screenshot: Blob }) {
  const url = useScreenshotUrl(screenshot)

  return (
    <figure className="qa-capture">
      {url && <img src={url} alt="Zone commentée, cible encadrée en bleu" />}
      <figcaption>{message}</figcaption>
    </figure>
  )
}

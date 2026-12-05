import { useScreenshotUrl } from './useScreenshotUrl'

export function FeedbackCapture({ message, screenshot }: { message: string; screenshot: Blob }) {
  const url = useScreenshotUrl(screenshot)

  return (
    <figure className="qa-capture">
      {url && <img src={url} alt="Commented area with the target outlined in blue" />}
      <figcaption>{message}</figcaption>
    </figure>
  )
}

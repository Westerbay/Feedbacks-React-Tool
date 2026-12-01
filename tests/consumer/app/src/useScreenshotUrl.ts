import { useEffect, useState } from 'react'

export function useScreenshotUrl(screenshot: Blob) {
  const [url, setUrl] = useState('')

  useEffect(() => {
    const objectUrl = URL.createObjectURL(screenshot)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [screenshot])

  return url
}

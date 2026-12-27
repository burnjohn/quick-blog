import { useEffect, useRef } from 'react'
import { useApiMutation } from '../../../core'
import { blogApi } from '../../../../api'

// Records one view per published blog id. Failures are ignored silently.
// The ref survives StrictMode's double effect run, so the request fires once.
export function useRecordView(blog) {
  const { mutate } = useApiMutation({ showToast: false })
  const recordedId = useRef(null)
  const blogId = blog?.isPublished ? blog._id : null

  useEffect(() => {
    if (!blogId || recordedId.current === blogId) return
    recordedId.current = blogId
    mutate(() => blogApi.recordView(blogId))
  }, [blogId, mutate])
}

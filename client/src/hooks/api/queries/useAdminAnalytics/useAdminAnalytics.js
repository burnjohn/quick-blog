import { useApiQuery } from '../../../core'
import { adminApi } from '../../../../api'
import { MESSAGES } from '../../../../constants/messages'

// No error toast: a 403 (author) is shown by the page as a restricted notice.
export function useAdminAnalytics({ month, enabled = true } = {}) {
  const { data, loading, error, refetch } = useApiQuery(
    () => adminApi.getAnalytics(month),
    {
      enabled,
      dependencies: [month],
      showErrorToast: false,
      errorMessage: MESSAGES.ERROR_FETCH_ANALYTICS
    }
  )

  return { analytics: data || null, loading, error, refetch }
}

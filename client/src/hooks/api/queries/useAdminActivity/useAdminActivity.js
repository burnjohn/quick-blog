import { useApiQuery } from '../../../core'
import { adminApi } from '../../../../api'
import { MESSAGES } from '../../../../constants/messages'

export function useAdminActivity({ page = 1, limit = 20, actor, action, enabled = true } = {}) {
  const { data, loading, error, refetch } = useApiQuery(
    () => adminApi.getActivity({ page, limit, actor: actor || undefined, action: action || undefined }),
    {
      enabled,
      dependencies: [page, limit, actor, action],
      showErrorToast: false,
      errorMessage: MESSAGES.ERROR_FETCH_ACTIVITY
    }
  )

  return {
    items: data?.items || [],
    total: data?.total || 0,
    page: data?.page || page,
    limit: data?.limit || limit,
    loading,
    error,
    refetch
  }
}

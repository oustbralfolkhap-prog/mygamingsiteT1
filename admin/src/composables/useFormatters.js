/**
 * Shared formatting utilities used across admin views.
 * Extracted from PlayerDetailView, PlayersView, WithdrawalQueue, etc.
 * Views can be gradually refactored to use this composable.
 */
import { ADMIN_TIMEZONE } from '@/utils/timezone'

export function useFormatters() {
  const fmtMoney = (v = 0) => {
    return Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A'
    return new Date(dateStr).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: ADMIN_TIMEZONE
    })
  }

  const formatDateShort = (dateStr) => {
    if (!dateStr) return 'N/A'
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: ADMIN_TIMEZONE
    })
  }

  const getStatusClass = (status) => {
    if (status === 'active' || status === 'approved') return 'bg-success/20 text-success'
    if (status === 'pending') return 'bg-warning/20 text-warning'
    return 'bg-error/20 text-error'
  }

  const copyToClipboard = async (text) => {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      return false
    }
  }

  return { fmtMoney, formatDate, formatDateShort, getStatusClass, copyToClipboard }
}

'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2, Rocket, X } from 'lucide-react'
import { initiatePaymentClient, getPaymentStatusClient, previewPaymentClient } from '@/lib/payments.client'
import type { PaymentMethod, SubscriptionPlan } from '@/types/subscription'
import { formatMoneyUGX } from '@/lib/format-money'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/toast-provider'

const NETWORK_LOGOS: Record<PaymentMethod, { src: string; label: string }> = {
  airtel: {
    src: 'https://cdn-webportal.airtelstream.net/website/airtel-money/uganda/assets/images/airtel-logo.png',
    label: 'Airtel Money',
  },
  mtn: {
    src: 'https://momo.mtn.com/wp-content/uploads/sites/15/2022/07/Group-360.png?w=360',
    label: 'MTN Mobile Money',
  },
}

function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 9)
  if (digits.length <= 3) return digits
  if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`
}

function NetworkIcon({
  method,
  size = 18,
}: {
  method: PaymentMethod
  size?: number
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const { src, label } = NETWORK_LOGOS[method]

  useEffect(() => {
    setImgFailed(false)
  }, [method])

  if (!imgFailed) {
    return (
      <img
        src={src}
        alt={label}
        width={size}
        height={size}
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size }}
        className="shrink-0 rounded-sm object-contain"
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        backgroundColor:
          method === 'airtel'
            ? 'var(--airtel-color, #E40000)'
            : 'var(--mtn-color, #FFCB05)',
        color:
          method === 'airtel'
            ? 'var(--airtel-ink, #ffffff)'
            : 'var(--mtn-ink, #111827)',
      }}
      className="inline-flex shrink-0 items-center justify-center rounded-sm text-[9px] font-extrabold leading-none"
    >
      {method === 'airtel' ? 'A' : 'M'}
    </span>
  )
}

const POLL_INTERVAL_MS = 3000
const MAX_POLLS = 20

export function PaymentModal({
  plan,
  onClose,
  onSuccess,
}: {
  plan: SubscriptionPlan
  onClose: () => void
  onSuccess: () => void
}) {
  const { showToast } = useToast()
  const [method, setMethod] = useState<PaymentMethod>('airtel')
  const [phone, setPhone] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [statusText, setStatusText] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [amountToPay, setAmountToPay] = useState<number | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(true)
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  function clearPollInterval() {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current)
      pollIntervalRef.current = null
    }
  }

  useEffect(() => {
    return () => clearPollInterval()
  }, [])

  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [])

  useEffect(() => {
    async function fetchPreview() {
      try {
        const res = await previewPaymentClient(plan.id)
        setAmountToPay(res.amount)
      } catch {
        setAmountToPay(plan.price)
      } finally {
        setLoadingPreview(false)
      }
    }
    fetchPreview()
  }, [plan.id, plan.price])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !submitting) onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose, submitting])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    clearPollInterval()
    setError(null)
    setStatusText(null)

    const digits = phone.replace(/\D/g, '')
    if (digits.length !== 9) {
      const msg = 'Please enter a valid 9-digit phone number!'
      setError(msg)
      showToast(msg, 'error', { title: 'Invalid number' })
      return
    }

    setSubmitting(true)
    try {
      const res = await initiatePaymentClient({
        plan_id: plan.id,
        method,
        phone_number: `+256${digits}`,
      })

      const pinMsg = 'Enter PIN to confirm payment!'
      setStatusText(pinMsg)
      showToast(pinMsg, 'info', { title: 'Payment prompt sent!', duration: 4000 })

      let attempts = 0
      const paymentId = res.payment.id
      pollIntervalRef.current = setInterval(async () => {
        attempts++
        try {
          const p = await getPaymentStatusClient(paymentId)
          if (p.status === 'completed') {
            clearPollInterval()
            setStatusText('Payment confirmed!')
            showToast('Payment confirmed!', 'success', { title: 'Payment successful' })
            setTimeout(() => onSuccess(), 800)
            return
          }
          if (p.status === 'failed') {
            clearPollInterval()
            const failMsg = 'Payment failed. Please use Airtel!'
            setError(failMsg)
            showToast(failMsg, 'error', { title: 'Payment failed' })
            setSubmitting(false)
            setStatusText(null)
            return
          }
        } catch {
        }
        if (attempts >= MAX_POLLS) {
          clearPollInterval()
          const slowMsg = 'Payment is taking longer. Check your notifications.'
          setError(slowMsg)
          showToast(slowMsg, 'info', { title: 'Still processing', duration: 4500 })
          setSubmitting(false)
          setStatusText(null)
        }
      }, POLL_INTERVAL_MS)
    } catch (err) {
      clearPollInterval()
      const errMsg = err instanceof Error ? err.message : 'Could not initiate payment'
      setError(errMsg)
      showToast(errMsg, 'error', { title: 'Payment error' })
      setSubmitting(false)
      setStatusText(null)
    }
  }

  return (
    <div className="fixed inset-0 z-[9990] flex items-center justify-center overflow-y-auto p-4">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        onClick={() => !submitting && onClose()}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-md overflow-hidden rounded-md border border-border bg-card shadow-2xl"
      >
        <div
          className="flex items-center justify-between px-5 py-4"
          style={{ backgroundColor: 'var(--brand-primary)' }}
        >
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white sm:text-base">
            <Rocket size={18} />
            Complete Payment
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white transition hover:bg-white/30 disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="rounded-md bg-muted/50 p-4 text-center">
            <p className="text-sm text-muted-foreground">
              You&apos;re subscribing to
            </p>
            <p className="mt-1 text-base font-bold text-foreground">{plan.name} Plan</p>

            <div className="mt-2 text-lg font-bold" style={{ color: 'var(--brand-primary)' }}>
              {loadingPreview ? (
                <span className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 size={14} className="animate-spin" /> Calculating balance...
                </span>
              ) : (
                formatMoneyUGX(amountToPay ?? plan.price)
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-medium text-foreground">
                Payment Network
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setMethod('airtel')}
                  style={
                    method === 'airtel'
                      ? {
                          borderColor: 'var(--brand-accent)',
                          boxShadow: '0 0 0 1px var(--brand-accent)',
                        }
                      : undefined
                  }
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition ${
                    method === 'airtel'
                      ? 'bg-muted text-foreground'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <NetworkIcon method="airtel" size={16} />
                  <span>Airtel</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setMethod('mtn')}
                  style={
                    method === 'mtn'
                      ? {
                          borderColor: 'var(--brand-accent)',
                          boxShadow: '0 0 0 1px var(--brand-accent)',
                        }
                      : undefined
                  }
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition ${
                    method === 'mtn'
                      ? 'bg-muted text-foreground'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <NetworkIcon method="mtn" size={16} />
                  <span>MTN</span>
                </button>
              </div>
            </div>
            <Select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              disabled={submitting}
            >
              <option value="airtel">Airtel Money</option>
              <option value="mtn">MTN Mobile Money</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">
              Mobile Money Phone Number
            </label>
            <div className="flex items-center gap-2">
              <span className="flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-input bg-muted px-2.5 text-sm text-muted-foreground">
                <NetworkIcon method={method} size={16} />
                <span>+256</span>
              </span>
              <Input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
                placeholder={method === 'airtel' ? '752 123 456' : '772 123 456'}
                disabled={submitting || loadingPreview}
              />
            </div>
          </div>

          {error && (
            <div
              className="rounded-md border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--danger-bg)',
                borderColor: 'var(--danger-border)',
                color: 'var(--danger-fg)',
              }}
            >
              {error}
            </div>
          )}

          {statusText && (
            <div
              className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--warning-bg)',
                borderColor: 'var(--warning-border)',
                color: 'var(--warning-fg)',
              }}
            >
              <Loader2 size={14} className="shrink-0 animate-spin" />
              {statusText}
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={submitting}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || loadingPreview}
              //disabled={true}
              className="flex-1"
            >
              {submitting && <Loader2 size={14} className="mr-2 animate-spin" />}
              Pay Now
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
'use client'

import { useState } from 'react'
import {
  ShieldCheck,
  Lock,
  Loader2,
  Eye,
  EyeOff,
  Trash2,
  Shield,
} from 'lucide-react'
import { changePasswordClient } from '@/lib/settings.client'
import { PageHeader } from '@/components/layout/page-header'
import { SettingsLinkRow } from '@/components/layout/settings-link-row'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast-provider'

export function SettingsView({ role }: { role: string }) {
  const { showToast } = useToast()

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const [busy, setBusy] = useState(false)

  const base = role === 'teacher' ? '/teacher/settings' : '/learner/settings'
  const dashboardHref = role === 'teacher' ? '/teacher/dashboard' : '/learner/dashboard'

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault()
    if (!currentPassword || !newPassword || !confirmPassword) {
      return showToast('Please fill out all fields', 'error')
    }
    if (newPassword !== confirmPassword) {
      return showToast('New passwords do not match', 'error')
    }
    if (newPassword.length < 8) {
      return showToast('Password must be at least 8 characters', 'error')
    }

    setBusy(true)
    try {
      await changePasswordClient({
        current_password: currentPassword,
        new_password: newPassword,
      })
      showToast('Password changed successfully', 'success')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to change password'
      showToast(message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Settings" fallbackHref={dashboardHref} />

      <div className="mx-auto max-w-3xl space-y-6 px-3 py-6 sm:space-y-8 sm:px-4 sm:py-8">
        <Card className="p-5 sm:p-8">
          <h2 className="mb-6 flex items-center gap-2 border-b border-border pb-4 text-base font-semibold text-foreground sm:text-lg">
            <Lock size={18} style={{ color: 'var(--brand-accent)' }} />
            Change Password
          </h2>

          <form onSubmit={handlePasswordChange} className="space-y-5">
            <div className="space-y-1.5">
              <label htmlFor="current-password" className="block text-sm font-medium text-foreground">
                Current Password
              </label>
              <div className="relative">
                <Input
                  id="current-password"
                  type={showCurrent ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={e => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(prev => !prev)}
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition hover:text-foreground"
                >
                  {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="new-password" className="block text-sm font-medium text-foreground">
                New Password
              </label>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNew(prev => !prev)}
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition hover:text-foreground"
                >
                  {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="confirm-password" className="block text-sm font-medium text-foreground">
                Confirm New Password
              </label>
              <div className="relative">
                <Input
                  id="confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(prev => !prev)}
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition hover:text-foreground"
                >
                  {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={busy} className="w-full sm:w-auto">
                {busy && <Loader2 size={16} className="mr-2 animate-spin" />}
                Update Password
              </Button>
            </div>
          </form>
        </Card>

        <Card className="p-5 sm:p-8">
          <h2 className="mb-6 flex items-center gap-2 border-b border-border pb-4 text-base font-semibold text-foreground sm:text-lg">
            <Shield size={18} style={{ color: 'var(--brand-accent)' }} />
            Legal &amp; Support
          </h2>
          <div className="divide-y divide-border">
            <SettingsLinkRow label="Privacy Policy" href={`${base}/privacy`} />
            <SettingsLinkRow label="Terms of Service" href={`${base}/terms`} />
            <SettingsLinkRow label="Contact Us" href={`${base}/contact`} />
          </div>
        </Card>

        <Card className="p-5 sm:p-8">
          <h2 className="mb-6 flex items-center gap-2 border-b border-border pb-4 text-base font-semibold text-foreground sm:text-lg">
            <ShieldCheck size={18} style={{ color: 'var(--brand-accent)' }} />
            Account Security
          </h2>

          <div
            aria-disabled="true"
            className="flex flex-col items-start justify-between gap-4 rounded-md p-5 sm:flex-row sm:items-center"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--danger-bg) 30%, transparent)',
              border: '1px solid color-mix(in srgb, var(--danger-border) 40%, transparent)',
            }}
          >
            <div>
              <p className="font-semibold" style={{ color: 'var(--danger-fg)' }}>
                Delete account
              </p>
              <p className="mt-1 text-sm opacity-80" style={{ color: 'var(--danger-fg)' }}>
                Permanently remove your account and all associated data. This action cannot be undone.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled
              className="w-full shrink-0 sm:w-auto"
              style={{
                borderColor: 'color-mix(in srgb, var(--danger-border) 40%, transparent)',
                color: 'var(--danger-fg)',
              }}
            >
              <Trash2 size={16} className="mr-2" />
              Delete Account
            </Button>
          </div>
        </Card>
      </div>
    </>
  )
}
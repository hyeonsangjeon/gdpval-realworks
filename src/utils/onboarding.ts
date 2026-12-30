import { readStored, writeStored } from '../lib/storage'

const keyOf = (tabId: string) => `gdpval-hint-${tabId}-dismissed`

export const onboarding = {
  isHintDismissed: (tabId: string) => readStored(keyOf(tabId)) === 'true',
  dismissHint: (tabId: string) => writeStored(keyOf(tabId), 'true'),
}

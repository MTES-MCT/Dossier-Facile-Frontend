import { useTenantStore } from '@/stores/tenant-store'
import { computed } from 'vue'
import { useRoute, type RouteLocationRaw } from 'vue-router'

export type DocumentOwnerKey = 'tenant' | 'couple' | 'guarantor' | 'couple-guarantor'

/**
 * Tells whose document is being uploaded, and where their name can be edited.
 */
export function useDocumentOwner(textKey: DocumentOwnerKey) {
  const store = useTenantStore()
  const route = useRoute()

  // False as well when the tenant fills in the application for someone else
  const isSelf = computed(
    () =>
      textKey === 'tenant' &&
      (store.user.tenantType !== 'CREATE' || store.user.ownerType !== 'THIRD_PARTY')
  )

  // Undefined when the name comes from FranceConnect, because the user cannot edit it
  const nameFormRoute = computed<RouteLocationRaw | undefined>(() => {
    if (isSelf.value && store.isFranceConnected) return undefined
    const { tenantId, guarantorId, step } = route.params
    switch (textKey) {
      case 'couple':
        return { name: 'CoupleName', params: { tenantId, step } }
      case 'guarantor':
        return { name: 'GuarantorName', params: { guarantorId } }
      case 'couple-guarantor':
        return { name: 'TenantGuarantorName', params: { tenantId, guarantorId, step } }
      default:
        return { name: 'TenantName' }
    }
  })

  return { isSelf, nameFormRoute }
}

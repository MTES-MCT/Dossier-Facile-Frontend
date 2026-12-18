import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DfDocument } from 'df-shared-next/src/models/DfDocument'
import type { User } from 'df-shared-next/src/models/User'
import { RegisterService } from '@/services/RegisterService'
import { useTenantStore } from '@/stores/tenant-store'

vi.mock('@/services/RegisterService', () => ({
  RegisterService: { commentAnalysis: vi.fn().mockResolvedValue({}) }
}))

const report = (id: number) => ({
  id,
  analysisStatus: 'DENIED' as const,
  failedRules: [],
  passedRules: [],
  inconclusiveRules: [],
  createdAt: '2026-12-16T10:00:00'
})
const document = (id: number): DfDocument => ({ id, documentAnalysisReport: report(id) })

describe('analysis report in the tenant store', () => {
  let store: ReturnType<typeof useTenantStore>
  beforeEach(() => {
    setActivePinia(createPinia())
    store = useTenantStore()
    const tenant = { id: 1, documents: [document(10)] }
    const spouse = { id: 2, documents: [document(20)] }
    store.user = {
      ...tenant,
      apartmentSharing: { tenants: [{ id: 1, documents: [document(10)] }, spouse] }
    } as unknown as User
    store.selectedGuarantor = { id: 3, documents: [document(30)] }
  })

  const loadedDocument = (id: number) =>
    ({
      10: store.user.documents?.[0],
      20: store.user.apartmentSharing.tenants[1].documents?.[0],
      30: store.selectedGuarantor?.documents?.[0]
    })[id]

  const owners: [owner: string, documentId: number][] = [
    ['tenant', 10],
    ['spouse', 20],
    ['guarantor', 30]
  ]

  it.each(owners)(
    'keeps the explanation written on the document of the %s',
    async (_owner, documentId) => {
      const params = { documentId, tenantId: 1, comment: 'Nom de naissance' }
      await store.saveDocumentComment(params)

      expect(RegisterService.commentAnalysis).toHaveBeenCalledWith(params)
      expect(loadedDocument(documentId)?.documentAnalysisReport?.comment).toBe('Nom de naissance')
    }
  )

  it.each(owners)(
    'replaces the analysis report of the document of the %s',
    (_owner, documentId) => {
      const newReport = report(99)
      store.updateDocumentAnalysisReport(documentId, newReport)

      expect(loadedDocument(documentId)?.documentAnalysisReport).toEqual(newReport)
    }
  )
})

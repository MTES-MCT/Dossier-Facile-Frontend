import type { User } from 'df-shared-next/src/models/User'

export type EnrollmentStatus = 'ENROLLED' | 'ADMITTED' | 'UNKNOWN'

export type DasStudentAdmission = {
  establishmentName?: string
  // ISO dates
  startDate?: string
  endDate?: string
  status: EnrollmentStatus
}

// Answer of POST /api/register/documentProfessional/dasStudentStatus. The admissions are shown right after the
// retrieval; afterwards the document only carries a summary (DfDocument.dasStudentStatus).
export type DasStudentStatusFetchResult = {
  tenant: User
  holderName: string
  // Enrolled first, then most recent start date first
  admissions: DasStudentAdmission[]
}

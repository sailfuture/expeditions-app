// The forms students and families fill in live on the expeditions site, not in this app: the crew
// job application and the parent's Student Information Form. What they send is still saved in this
// app's Xano tables, so staff read it here (Applications, Intake Records). This app's old /apply
// and /intake addresses forward to the pages below (see next.config.mjs).
export const EXPEDITIONS_SITE_URL = "https://www.witexpeditions.org"

/** The crew job application, filed under one expedition when its id is given. */
export function jobApplicationUrl(expeditionId?: number | null) {
  const url = `${EXPEDITIONS_SITE_URL}/expedition-job-application`
  return expeditionId ? `${url}?expedition=${expeditionId}` : url
}

/** The Student Information Form a parent or guardian fills in before their student sails. */
export const INTAKE_FORM_URL = `${EXPEDITIONS_SITE_URL}/expedition-intake`

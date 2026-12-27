/** Official published aggregates. These are CONTEXT, not a model training source.
 *  US SCF reference unit: families, age of reference person (2025 USD).
 *  Canada SFS reference unit: economic families and unattached persons,
 *  classified by age of main income earner (2023 CAD).
 *  Survey definitions, years and currencies differ. Do not combine them or
 *  compare to a user's investment balance (which is not net worth).
 */
export type ReferenceCountry = 'us' | 'ca'
export type ReferencePoint = {
  country: ReferenceCountry
  label: string
  currency: 'USD' | 'CAD'
  year: number
  under35: number
  overall: number
  ageMedians: readonly { label: string; minAge: number; maxAge: number; median: number }[]
  under35Description: string
  populationDescription: string
  sourceName: string
  sourceUrl: string
  detail: string
}

export const REFERENCES: Record<ReferenceCountry, ReferencePoint> = {
  us: {
    country: 'us', label: 'United States', currency: 'USD', year: 2025,
    under35: 33_000, overall: 215_900,
    ageMedians: [
      { label: "Under 35", minAge: 0, maxAge: 34, median: 33_000 },
      { label: "35–44", minAge: 35, maxAge: 44, median: 155_600 },
      { label: "45–54", minAge: 45, maxAge: 54, median: 253_700 },
      { label: "55–64", minAge: 55, maxAge: 64, median: 411_900 },
      { label: "65–74", minAge: 65, maxAge: 74, median: 431_300 },
      { label: "75+", minAge: 75, maxAge: 120, median: 504_900 },
    ],
    under35Description: 'Families with a reference person younger than 35',
    populationDescription: 'U.S. families, as defined by the Survey of Consumer Finances',
    sourceName: 'Federal Reserve · Survey of Consumer Finances, 2025',
    sourceUrl: 'https://www.federalreserve.gov/publications/october-2026-changes-in-us-family-finances-from-2022-to-2025.htm',
    detail: 'The latest published U.S. survey reports a 2025 median family net worth of $33,000 for families younger than 35 and $215,900 across all families.',
  },
  ca: {
    country: 'ca', label: 'Canada', currency: 'CAD', year: 2023,
    under35: 159_100, overall: 519_700,
    ageMedians: [
      { label: "Under 35", minAge: 0, maxAge: 34, median: 159_100 },
      { label: "35–44", minAge: 35, maxAge: 44, median: 409_300 },
      { label: "45–54", minAge: 45, maxAge: 54, median: 675_800 },
      { label: "55–64", minAge: 55, maxAge: 64, median: 873_400 },
      { label: "65+", minAge: 65, maxAge: 120, median: 738_900 },
    ],
    under35Description: 'Economic families and unattached persons whose main income earner is younger than 35',
    populationDescription: 'Canadian economic families and persons not in an economic family',
    sourceName: 'Statistics Canada · Survey of Financial Security, 2023',
    sourceUrl: 'https://www150.statcan.gc.ca/n1/daily-quotidien/241029/t001a-eng.htm',
    detail: 'Canada’s 2023 survey reports a median family-unit net worth of C$159,100 for those younger than 35 and C$519,700 overall.',
  },
}

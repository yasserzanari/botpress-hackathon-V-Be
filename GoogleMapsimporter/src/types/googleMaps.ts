export type GoogleReview = {
  author_name?: string
  rating?: number
  text?: string
  language?: string
  time?: number
}

export type GooglePhoto = {
  photo_reference: string
  height?: number
  width?: number
  html_attributions?: string[]
}

export type AddressComponent = {
  long_name: string
  short_name: string
  types: string[]
}

export type PlaceDetails = {
  place_id: string
  name: string
  formatted_address?: string
  address_components?: AddressComponent[]
  geometry?: {
    location?: { lat: number; lng: number }
  }
  international_phone_number?: string
  formatted_phone_number?: string
  website?: string
  url?: string
  business_status?: string
  types?: string[]
  opening_hours?: { weekday_text?: string[] }
  current_opening_hours?: { weekday_text?: string[] }
  rating?: number
  user_ratings_total?: number
  reviews?: GoogleReview[]
  photos?: GooglePhoto[]
  price_level?: number
  editorial_summary?: { overview?: string }
}

export type TextSearchCandidate = {
  place_id: string
  name: string
  formatted_address?: string
  business_status?: string
  types?: string[]
  rating?: number
  user_ratings_total?: number
  photos?: GooglePhoto[]
}

export type ReviewAnalysis = {
  strengthsSummary: string
  weaknessesSummary: string
  mainDesire: string
  frequentObjections: string
  toneHints: string[]
  audienceHints: string
  positioningHints: string
  keywords: string[]
}

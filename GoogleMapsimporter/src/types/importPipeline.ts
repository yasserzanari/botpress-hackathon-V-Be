export type ParsedBusinessIntent =
  | { kind: 'place_id'; placeId: string }
  | { kind: 'text_query'; query: string }

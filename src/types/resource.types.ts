export interface VideoResource {
  title: string
  url: string
  author?: string
  duration?: string
  cover?: string
  sourceUrl: string
  sourceDomain: string
  extractedAt: string
}

export interface BatchVideoRequest {
  userId: string
  videos: VideoResource[]
  sourceUrl: string
  extractedAt: string
}

export interface VideoResourceRecord {
  id?: string
  user_id: string
  title: string
  url: string
  author?: string
  duration?: string
  cover?: string
  source_url: string
  source_domain: string
  category?: string
  tags?: string[]
  extracted_at: string
  created_at?: string
}

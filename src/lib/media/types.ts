export type RenderEngine = 'workers-ai' | 'remote' | 'local';

export type ProviderId = 'workers-ai' | 'remote' | 'none';

export interface GeneratedMedia {
  id: string;
  engine: RenderEngine;
  model: string;
  prompt: string;
  contentType: string;
  bytes: number;
  aspect: string;
  seed: number;
  createdAt: number;
  neurons?: number;
  /** Same-origin proxy path served from Workers KV memory. */
  url: string;
  /** Public R2 URL when the object is also archived. */
  r2Url?: string;
  /** Present when the run fell back to generated artwork. */
  fallbackReason?: string;
}

export interface MediaItem {
  id: string;
  url: string;
  contentType: string;
  bytes: number;
  prompt: string;
  title: string;
  model: string;
  modelLabel: string;
  studio: string;
  aspect: string;
  seed: number;
  createdAt: number;
  engine: RenderEngine;
  r2Key?: string;
  r2Url?: string;
  favorite: boolean;
}

export interface ServiceStatus {
  ok: boolean;
  version: string;
  providers: {
    image: ProviderId;
    speech: ProviderId;
    llm: ProviderId;
  };
  storage: {
    kv: boolean;
    r2: boolean;
    bucket: string | null;
  };
  models: string[];
  notes: string[];
}
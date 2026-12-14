export type Megillah = {
  id: string;
  issue: number;
  releaseDate: Date | string | null;
  url: string | null;
  thumbnailPath: string | null;
  thumbnailPathOnFirebaseStorage: string | null;
  pdfPathOnFirebaseStorage?: string | null;
  /** Line color taken from the cover. An admin can replace the precomputed value. */
  accentColor?: string | null;
};

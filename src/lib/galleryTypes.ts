export interface GalleryCategory {
  id: string;
  name: string;
}

export interface GalleryTeam {
  id: string;
  name: string;
  categoryId: string;
}

export interface GalleryPhoto {
  id: string;
  name: string;
  width: number | null;
  height: number | null;
  thumbnailUrl: string;
  imageUrl: string;
}

export interface GalleryAlbum {
  id: string;
  name: string;
  categoryId: string;
  teamId: string;
  photoCount: number;
  updatedAt: string | null;
  cover: GalleryPhoto | null;
}

export interface GalleryCatalog {
  connection: "connected" | "pending";
  categories: GalleryCategory[];
  teams: GalleryTeam[];
  albums: GalleryAlbum[];
}

export interface GalleryAlbumDetail {
  connection: "connected" | "pending";
  album: GalleryAlbum;
  category: GalleryCategory;
  team: GalleryTeam;
  photos: GalleryPhoto[];
}

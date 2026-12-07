export const NEWS_CATEGORIES = ["CLUB", "AVISOS", "CRÓNICA", "ESCUELA"] as const;
export interface NewsItem {
  _id: string;
  titulo: string;
  categoria: string;
  fecha: string;
  descripcion: string;
  contenido: any[];
  imagePath?: string;
  imageAlt?: string;
  imageUrl?: string;
  imagenPrincipal?: any;
  published: boolean;
  deletedAt?: string;
  updatedAt: string;
}
export interface NewsSettings { title: string; subtitle: string; homeCount: number }
export interface NewsCatalog { schema: 1; revision: string; items: NewsItem[]; settings: NewsSettings }
export const DEFAULT_NEWS_SETTINGS: NewsSettings = {
  title: "Últimas noticias", subtitle: "Mantente al día de todo lo que ocurre en el CV Noáin.", homeCount: 3,
};

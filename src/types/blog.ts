export interface BlogRelatedService {
  label: string;
  href: string;
}

export interface BlogPost {
  id: string;
  title: string;
  excerpt: string;
  summary?: string;
  slug: string;
  publishedAt: string;
  updatedAt?: string;
  category: string;
  readTime: string;
  author: string;
  tags: string[];
  featured?: boolean;
  content: string;
  relatedServices?: BlogRelatedService[];
}

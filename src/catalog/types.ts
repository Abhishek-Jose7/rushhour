export type CatalogStatus = "D1" | "D2" | "CAT";
export type CatalogClass =
  | "detector"
  | "config"
  | "measure-only"
  | "scale-gated"
  | "reference"
  | "advisory"
  | "manual"
  | "security-pack"
  | "not-a-check";

export interface Family {
  name: string;
  status: CatalogStatus;
  itemClass: CatalogClass;
  items: string[];
  description: string;
}

export interface CatalogItem {
  id: string;
  title: string;
  family: string;
  status: CatalogStatus;
  itemClass: CatalogClass;
}

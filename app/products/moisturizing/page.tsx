import { Metadata } from "next"
import { allProducts, productCategories } from "@/lib/products"
import { ProductCategoryView } from "@/components/product-category-view"

export const metadata: Metadata = {
  title: "Moisturizing Lotion for Incontinence Skin Care | DS CARO",
  description:
    "B2B wholesale fragrance-free, alcohol-free daily moisturizing lotion for dry, fragile skin in incontinence care — the moisturize step that completes the cleanse–protect–moisturize routine. OEM/private label.",
  openGraph: {
    title: "Daily Moisturizing Lotion for Incontinence Care | DS CARO",
    description:
      "Fragrance-free, alcohol-free moisturizing lotion for skin exposed to frequent cleansing in adult incontinence care.",
  },
}

export default function CategoryPage() {
  const category = productCategories.find((c) => c.slug === "moisturizing")
  if (!category) return null
  const products = allProducts.filter((product) => product.category === "Moisturizing")
  return <ProductCategoryView category={category} products={products} />
}

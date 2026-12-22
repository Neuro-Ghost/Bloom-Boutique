"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { colorGroups } from "@/lib/colors";
import { parseList } from "@/lib/product";
import { ProductCard } from "./product-card";
import { Product, Category } from "@prisma/client";

interface ShopContentProps {
  products: (Product & { category: Category | null })[];
  categories: Category[];
}

const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "price-low", label: "Lowest price" },
  { value: "price-high", label: "Highest price" },
] as const;

type SortValue = (typeof SORTS)[number]["value"];

export function ShopContent({ products, categories }: ShopContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const category = searchParams.get("category") || "all";
  const query = searchParams.get("q");
  const color = searchParams.get("color");
  const saleOnly = searchParams.get("sale") === "1";
  const [search, setSearch] = useState(query ?? "");
  const searchRef = useRef<HTMLInputElement>(null);
  const [sort, setSort] = useState<SortValue>("newest");

  // The search icon in the header links here with ?q=
  useEffect(() => {
    if (query !== null) searchRef.current?.focus();
  }, [query]);

  const stockedCategories = useMemo(
    () =>
      categories.filter((c) => products.some((p) => p.category?.id === c.id)),
    [categories, products]
  );

  const groups = useMemo(
    () => colorGroups(products.flatMap((p) => parseList(p.colors))),
    [products]
  );
  const hasSale = products.some((p) => p.onSale);

  const filteredProducts = useMemo(() => {
    let result = [...products];

    if (category !== "all") {
      result = result.filter((p) => p.category?.slug === category);
    }

    if (saleOnly) {
      result = result.filter((p) => p.onSale);
    }

    if (color) {
      result = result.filter((p) =>
        colorGroups(parseList(p.colors)).some((group) => group.name === color)
      );
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.description || "").toLowerCase().includes(q)
      );
    }

    switch (sort) {
      case "price-low":
        result.sort((a, b) => a.price - b.price);
        break;
      case "price-high":
        result.sort((a, b) => b.price - a.price);
        break;
      case "newest":
      default:
        result.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
    }

    return result;
  }, [products, category, search, sort, saleOnly, color]);

  const setParam = (name: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === null) {
      params.delete(name);
    } else {
      params.set(name, value);
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const selectCategory = (slug: string) =>
    setParam("category", slug === "all" ? null : slug);

  const barRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
  } | null>(null);

  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const measure = () => {
      const active = bar.querySelector<HTMLButtonElement>(
        '[data-active="true"]'
      );
      if (active) {
        setIndicator({ left: active.offsetLeft, width: active.offsetWidth });
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [category, stockedCategories]);

  const clearFilters = () => {
    setSearch("");
    router.push(pathname, { scroll: false });
  };

  const activeCategory = categories.find((c) => c.slug === category);

  const pillClass = (active: boolean) =>
    `relative z-10 flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-medium transition-colors ${
      active ? "text-primary-foreground" : "text-foreground hover:text-primary"
    }`;

  return (
    <>
      <header className="mb-8 md:mb-12">
        <h1 className="font-heading text-4xl md:text-6xl">
          {activeCategory?.name ?? (saleOnly ? "On sale now" : "The collection")}
        </h1>
        {activeCategory?.description && (
          <p className="mt-3 max-w-prose text-muted-foreground md:text-lg">
            {activeCategory.description}
          </p>
        )}
      </header>

      <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchRef}
            type="search"
            aria-label="Search products"
            placeholder="Search the shop"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-full bg-card pl-10"
          />
        </div>
        <div className="flex items-center gap-1 md:gap-2">
          {SORTS.map((s) => (
            <button
              key={s.value}
              type="button"
              aria-pressed={sort === s.value}
              onClick={() => setSort(s.value)}
              className={`min-h-11 rounded-full px-3 text-sm transition-colors ${
                sort === s.value
                  ? "font-medium text-foreground underline decoration-primary decoration-2 underline-offset-8"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={barRef}
        role="group"
        aria-label="Filter by category"
        className="no-scrollbar relative -mx-4 mb-4 flex items-center gap-1 overflow-x-auto px-4 md:mx-0 md:px-0"
      >
        {indicator && (
          <span
            aria-hidden="true"
            className="absolute top-0 h-full rounded-full bg-primary transition-[left,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ left: indicator.left, width: indicator.width }}
          />
        )}
        <button
          type="button"
          data-active={category === "all"}
          aria-pressed={category === "all"}
          onClick={() => selectCategory("all")}
          className={pillClass(category === "all")}
        >
          All
        </button>
        {stockedCategories.map((c) => {
          const active = category === c.slug;
          return (
            <button
              key={c.id}
              type="button"
              data-active={active}
              aria-pressed={active}
              onClick={() => selectCategory(c.slug)}
              className={pillClass(active)}
            >
              {c.name}
            </button>
          );
        })}
      </div>

      {(groups.length > 1 || hasSale) && (
        <div
          role="group"
          aria-label="Filter by color and sale"
          className="no-scrollbar -mx-4 mb-8 flex items-center gap-1 overflow-x-auto px-4 md:mx-0 md:px-0"
        >
          {hasSale && (
            <button
              type="button"
              aria-pressed={saleOnly}
              onClick={() => setParam("sale", saleOnly ? null : "1")}
              className={`mr-2 flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors ${
                saleOnly
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-input hover:border-primary"
              }`}
            >
              On sale
            </button>
          )}
          {groups.map((group) => {
            const active = color === group.name;
            return (
              <button
                key={group.name}
                type="button"
                aria-pressed={active}
                aria-label={group.name}
                title={group.name}
                onClick={() => setParam("color", active ? null : group.name)}
                className="flex size-11 shrink-0 items-center justify-center"
              >
                <span
                  className={`size-7 rounded-full border border-foreground/20 ring-offset-2 ring-offset-background transition-shadow ${
                    active ? "ring-2 ring-primary" : "hover:ring-2 hover:ring-input"
                  }`}
                  style={{ backgroundColor: group.swatch }}
                />
              </button>
            );
          })}
          {(color || saleOnly) && (
            <button
              type="button"
              onClick={clearFilters}
              className="ml-2 flex min-h-11 shrink-0 items-center gap-1.5 text-sm underline-offset-4 hover:underline"
            >
              <X className="size-4" />
              Clear
            </button>
          )}
        </div>
      )}

      <p aria-live="polite" className="mb-6 text-sm text-muted-foreground">
        {filteredProducts.length}{" "}
        {filteredProducts.length === 1 ? "piece" : "pieces"}
      </p>

      {filteredProducts.length === 0 ? (
        <div className="py-20 text-center">
          <p className="text-muted-foreground">
            Nothing matches that. Try another word, color or category.
          </p>
          <Button
            variant="outline"
            className="mt-4 rounded-full"
            onClick={clearFilters}
          >
            Show everything
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </>
  );
}

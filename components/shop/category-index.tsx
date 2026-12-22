import Image from "next/image";
import Link from "next/link";

/** Category names at full size, each with a petal-shaped photo that opens on hover. */
export function CategoryIndex({
  categories,
}: {
  categories: { id: string; name: string; slug: string; photo?: string }[];
}) {
  return (
    <section
      aria-label="Shop by category"
      className="container mx-auto px-4 py-16 md:px-6 md:py-28"
    >
      <ul className="group/list">
        {categories.map((category) => (
          <li
            key={category.id}
            className="border-b transition-opacity duration-300 lg:group-hover/list:opacity-35 lg:hover:opacity-100!"
          >
            <Link
              href={`/shop?category=${category.slug}`}
              className="group relative flex items-center justify-between gap-4 hover:z-10"
            >
              <span className="py-3 font-heading text-[clamp(3.25rem,11vw,10rem)] leading-[1.12] tracking-[-0.03em] transition-[translate,color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:text-primary group-hover:italic lg:group-hover:translate-x-6">
                {category.name}
              </span>
              {category.photo && (
                <span className="petal-mask relative block size-20 shrink-0 bg-secondary transition-[scale,rotate] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] sm:size-28 lg:mr-10 lg:size-36 lg:-rotate-12 lg:group-hover:scale-[2.4] lg:group-hover:rotate-0 lg:group-focus-visible:scale-[2.4] lg:group-focus-visible:rotate-0">
                  <Image
                    src={category.photo}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 350px, 112px"
                    className="object-cover object-top"
                  />
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

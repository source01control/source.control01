import Image from "next/image";
import Link from "next/link";

export type HomeFeedItemProps = {
  href: string;
  image: string;
  imageAlt: string;
  tag?: string;
  title: string;
  excerpt: string;
  priority?: boolean;
};

export function HomeFeedItem({
  href,
  image,
  imageAlt,
  tag,
  title,
  excerpt,
  priority = false,
}: HomeFeedItemProps) {
  return (
    <Link href={href} className="home-feed-item group">
      <div className="home-feed-item__media">
        <Image
          src={image}
          alt={imageAlt}
          fill
          className="object-cover"
          sizes="(max-width: 719px) 100vw, (max-width: 1023px) 50vw, 33vw"
          priority={priority}
        />
        {tag ? <span className="home-feed-item__tag">{tag}</span> : null}
      </div>
      <div className="home-feed-item__copy">
        <h2 className="home-feed-item__title">{title}</h2>
        {excerpt ? <p className="home-feed-item__excerpt">{excerpt}</p> : null}
      </div>
    </Link>
  );
}

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { api, useSession } from "@/features/auth/session";

type ImageProps = Pick<
  React.ComponentProps<"img">,
  "alt" | "className" | "onError"
>;

export function BlobImage({
  content,
  ...props
}: ImageProps & { content: Blob }) {
  const element = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const image = element.current;
    if (!image) return;
    const url = URL.createObjectURL(content);
    image.src = url;
    return () => {
      image.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [content]);

  return <img ref={element} {...props} />;
}

export function StoredResourceImage({
  src,
  ...props
}: ImageProps & { src: string }) {
  const userId = useSession((state) => state.user?.id);
  const uploaded =
    /^\/api\/(?:admin|catalog)\/resources\/\d+\/image(?:\?|$)/.test(src);
  const image = useQuery({
    enabled: uploaded && userId !== undefined,
    queryKey: ["private", userId, "resource-image", src],
    queryFn: async ({ signal }) =>
      (await api.get<Blob>(src.slice(4), { signal, responseType: "blob" }))
        .data,
    gcTime: 30_000,
  });

  if (!uploaded)
    return (
      <img src={src} referrerPolicy="no-referrer" loading="lazy" {...props} />
    );
  return image.data ? <BlobImage content={image.data} {...props} /> : null;
}

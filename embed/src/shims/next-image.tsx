import React from "react";
import { publicAsset } from "./publicAssets";

type ImageProps = Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string | { src: string };
  priority?: boolean;
  fill?: boolean;
  quality?: number;
  unoptimized?: boolean;
};

const Image = ({ src, priority, fill, quality, unoptimized, alt = "", ...rest }: ImageProps) => {
  const url = typeof src === "string" ? src : src.src;
  return <img alt={alt} src={publicAsset(url)} {...rest} />;
};

export default Image;

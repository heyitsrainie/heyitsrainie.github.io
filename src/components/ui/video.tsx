/**
 * Video Player Component
 *
 * Video player based on react-player wrapper, supports custom poster, autoplay, mute and other features
 *
 * Usage example:
 * <Video
 *   src="" // Video resource URL, defaults to empty string
 *   poster="https://internal-amis-res.cdn.bcebos.com/images/2019-12/1577157239810/da6376bf988c.png" // Video poster image
 * />
 */

import ReactPlayer from 'react-player';
import { cn } from '@/lib/utils';

interface VideoProps {
    /** Video resource URL */
    src: string;
    /** Video poster image URL */
    poster?: string;
    /** Custom class name */
    className?: string;
    /** Whether to autoplay, defaults to false */
    autoPlay?: boolean;
    /** Whether to mute, defaults to false */
    muted?: boolean;
    /** Whether to show controls, defaults to true */
    controls?: boolean;
    /** Video aspect ratio, defaults to 'auto' */
    aspectRatio?: 'auto' | '16:9' | '4:3' | (string & {});
}

/** Convert "16:9" / "4:3" / "auto" into a CSS aspect-ratio value (or undefined for auto). */
function toCssAspectRatio(aspectRatio: VideoProps['aspectRatio']): string | undefined {
    if (!aspectRatio || aspectRatio === 'auto') return undefined;
    return aspectRatio.includes(':') ? aspectRatio.replace(':', ' / ') : aspectRatio;
}

export default function Video({
    className,
    src,
    poster,
    autoPlay = false,
    muted = false,
    controls = true,
    aspectRatio = 'auto'
}: VideoProps) {
    const ratio = toCssAspectRatio(aspectRatio);
    return (
        <div className={cn('min-w-[100px] w-full', className)} custom-component="video">
            <ReactPlayer
                src={src}
                poster={poster}
                playing={autoPlay}
                muted={muted}
                controls={controls}
                width="100%"
                height={ratio ? undefined : '100%'}
                style={ratio ? { aspectRatio: ratio } : undefined}
            />
        </div>
    );
}

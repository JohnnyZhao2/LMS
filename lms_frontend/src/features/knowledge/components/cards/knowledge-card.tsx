import * as React from 'react';
import { Link as LinkGlyph } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollContainer } from '@/components/ui/scroll-container';
import { Tooltip } from '@/components/ui/tooltip';
import type { KnowledgeListItem } from '@/types/knowledge';
import {
  formatStepsDisplayHtml,
  KNOWLEDGE_STEPS_CONTENT_CLASSNAME,
  plain,
} from '@/lib/knowledge-content';
import { cn } from '@/lib/utils';
import { setCleanDragImage } from '@/features/knowledge/utils/drag-image';
import { FocusOrbIcon } from '@/features/knowledge/components/shared/focus-icon';

interface KnowledgeCardMymindProps {
  item: KnowledgeListItem;
  onClick: (id: number) => void;
  onFocusOpen?: (id: number) => void;
  index: number;
  canSelect?: boolean;
  selectionActive?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: number) => void;
  canDrag?: boolean;
  onDragStartCard?: (item: KnowledgeListItem) => void;
  onDragEndCard?: () => void;
  onContextMenuCard?: (event: React.MouseEvent, item: KnowledgeListItem) => void;
}

const CARD_SURFACE_BASE =
  'relative overflow-hidden rounded-xl border border-border/80 bg-card shadow-surface transition-[transform,box-shadow,border-color] duration-200';

function getSourceHost(item: KnowledgeListItem): { host: string; url: string } | null {
  const url = item.related_links?.[0]?.url;
  if (!url) return null;
  try {
    return { host: new URL(url).host, url };
  } catch {
    const host = url.replace(/^https?:\/\//i, '').split('/')[0] ?? '';
    return host ? { host, url } : null;
  }
}

const KnowledgeCardMymindInner: React.FC<KnowledgeCardMymindProps> = ({
  item,
  onClick,
  onFocusOpen,
  index,
  canSelect = false,
  selectionActive = false,
  selected = false,
  onToggleSelect,
  canDrag = false,
  onDragStartCard,
  onDragEndCard,
  onContextMenuCard,
}) => {
  const stepsHtml = React.useMemo(
    () => formatStepsDisplayHtml(item.content_preview || ''),
    [item.content_preview],
  );
  const isShort = React.useMemo(() => plain(stepsHtml).length < 80, [stepsHtml]);
  const isCardSelected = canSelect && selected;
  const showFocusOrb = Boolean(onFocusOpen && !(canSelect && selectionActive));
  const source = getSourceHost(item);

  const handleCardClick = (e: React.MouseEvent) => {
    if (canSelect && (e.shiftKey || selectionActive)) {
      e.preventDefault();
      onToggleSelect?.(item.id);
      return;
    }
    onClick(item.id);
  };

  return (
    <div
      className="group relative [break-inside:avoid]"
      style={{
        animation: 'surface-enter .25s ease both',
        animationDelay: `${Math.min(index, 24) * 0.015}s`,
      }}
    >
      <div
        draggable={canDrag}
        onDragStart={(e) => {
          if (!canDrag) return;
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/lms-knowledge-id', String(item.id));
          setCleanDragImage(e);
          onDragStartCard?.(item);
        }}
        onDragEnd={() => onDragEndCard?.()}
        onContextMenu={(e) => onContextMenuCard?.(e, item)}
        onMouseDown={(e) => {
          if (canSelect && (e.shiftKey || selectionActive)) e.preventDefault();
        }}
        onClick={handleCardClick}
        style={{ padding: isShort ? '28px 26px 24px' : '24px 26px 22px' }}
        className={cn(
          CARD_SURFACE_BASE,
          'cursor-pointer',
          isCardSelected
            ? 'border-primary/50 shadow-elevated ring-2 ring-primary/15'
            : 'hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-elevated',
        )}
      >
        {showFocusOrb && (
          <Tooltip title="专注">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onFocusOpen?.(item.id);
              }}
              className="absolute top-[10px] right-[10px] z-[4] flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-none bg-transparent p-0 opacity-0 transition-opacity duration-180 hover:bg-transparent group-hover:opacity-100"
              aria-label="专注"
            >
              <FocusOrbIcon size={16} interactive />
            </Button>
          </Tooltip>
        )}

        {item.title && (
          <h3
            className="m-0 mb-[10px] font-semibold leading-[1.35] text-foreground"
            style={{ fontSize: isShort ? 18 : 16 }}
          >
            {item.title}
          </h3>
        )}
        {stepsHtml && (
          <ScrollContainer
            className={cn(
              KNOWLEDGE_STEPS_CONTENT_CLASSNAME,
              '-mx-[26px] max-h-[255px] overflow-y-auto px-[26px] text-[14.5px] leading-[1.7] text-foreground/80',
            )}
            dangerouslySetInnerHTML={{ __html: stepsHtml }}
          />
        )}
        {!(canSelect && selectionActive) && source && (
          <a
            href={source.url}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-none absolute right-0 bottom-0 inline-flex max-w-[62%] translate-y-1 items-center gap-1 overflow-hidden rounded-tl-[7px] border border-gray-200 bg-card px-[9px] py-[5px] text-[10.5px] whitespace-nowrap text-foreground opacity-0 text-ellipsis no-underline transition-[opacity,transform] duration-160 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100"
          >
            <LinkGlyph size={10} />
            {source.host}
          </a>
        )}
      </div>
    </div>
  );
};

export const KnowledgeCardMymind = React.memo(KnowledgeCardMymindInner);

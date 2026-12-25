'use client';
import { Renderer } from '@openuidev/react-lang';
import { twiggyLibrary } from './library';

export default function Cards({ ui, streaming, onSay }: { ui: string; streaming: boolean; onSay: (text: string, dishId?: string) => void }) {
  return (
    <Renderer
      response={ui}
      library={twiggyLibrary}
      isStreaming={streaming}
      onAction={(e) => {
        if (e.type === 'continue_conversation') onSay(e.humanFriendlyMessage, (e.params as { dish_id?: string })?.dish_id);
      }}
    />
  );
}

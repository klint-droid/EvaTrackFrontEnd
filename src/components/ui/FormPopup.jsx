import { createPortal } from 'react-dom';

/**
 * Reusable pop-up overlay for data-entry & registration forms.
 * - Keeps the user on their current page instead of navigating to a separate form screen.
 * - Uses a sharp 2px border radius container (applied on the child form) to stay visually
 *   distinct from rounded-2xl modal dialogs.
 * - Backdrop click dismissal is intentionally disabled so users never lose form progress;
 *   forms can only be exited via the Back button or Close (X) icon.
 */
export default function FormPopup({ isOpen = true, maxWidth = 'max-w-2xl', children }) {
    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[9998] flex items-center justify-center p-3 sm:p-6">
            {/* Dimmed backdrop — outside click disabled */}
            <div className="absolute inset-0 bg-slate-900/55 backdrop-blur-xs animate-in fade-in duration-150" />

            {/* Pop-up form host */}
            <div className={`relative w-full ${maxWidth} max-h-[92vh] flex flex-col animate-in zoom-in-95 fade-in duration-150`}>
                {children}
            </div>
        </div>,
        document.body
    );
}

import { X } from 'lucide-react';

export const Modal = ({ isOpen, onClose, title, children, className = "" }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="flex min-h-screen items-center justify-center p-4 text-center sm:p-0">
                <div
                    className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
                    aria-hidden="true"
                ></div>

                <div className={`relative transform overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-left shadow-2xl transition-all sm:my-8 sm:w-full sm:max-w-lg ${className}`}>
                    <div className="bg-white dark:bg-slate-900 px-5 pb-5 pt-5 sm:p-6">
                        <div className="flex justify-between items-center border-b border-gray-200 dark:border-gray-700 pb-4 mb-4">
                            <h3 className="text-lg font-semibold leading-6 text-gray-900 dark:text-gray-50">
                                {title}
                            </h3>
                            <button
                                type="button"
                                className="rounded-lg p-1.5 bg-white dark:bg-slate-900 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-none transition-colors"
                                onClick={onClose}
                            >
                                <span className="sr-only">Close</span>
                                <X className="h-5 w-5" aria-hidden="true" />
                            </button>
                        </div>
                        <div>
                            {children}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

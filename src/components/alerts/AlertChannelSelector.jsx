import { MessageSquare, Smartphone } from 'lucide-react';

export default function AlertChannelSelector({ channels, onChangeChannels }) {
    return (
        <div className="space-y-2.5">
            <div className="flex items-center justify-between">
                <label className="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center gap-1">
                    <span>Delivery Channels</span>
                    <span className="text-red-500">*</span>
                </label>
                <span className="text-[11px] text-slate-400 font-medium">
                    Select 1 or both channels
                </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                    className={`flex items-start gap-3 p-3.5 rounded-[2px] border cursor-pointer transition-all ${
                        channels.sms
                            ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 ring-1 ring-blue-500/20'
                            : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 bg-white dark:bg-slate-900'
                    }`}
                >
                    <input
                        type="checkbox"
                        checked={channels.sms}
                        onChange={(e) => onChangeChannels({ ...channels, sms: e.target.checked })}
                        className="w-4 h-4 mt-0.5 rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-600 cursor-pointer shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                            <MessageSquare
                                size={16}
                                className={channels.sms ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}
                            />
                            <span
                                className={`text-sm font-bold ${
                                    channels.sms
                                        ? 'text-blue-900 dark:text-blue-100'
                                        : 'text-slate-700 dark:text-slate-200'
                                }`}
                            >
                                SMS Broadcast
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5 leading-tight">
                            Direct text message to registered mobile phone numbers
                        </p>
                    </div>
                </label>

                <label
                    className={`flex items-start gap-3 p-3.5 rounded-[2px] border cursor-pointer transition-all ${
                        channels.push
                            ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 ring-1 ring-blue-500/20'
                            : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 bg-white dark:bg-slate-900'
                    }`}
                >
                    <input
                        type="checkbox"
                        checked={channels.push}
                        onChange={(e) => onChangeChannels({ ...channels, push: e.target.checked })}
                        className="w-4 h-4 mt-0.5 rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-600 cursor-pointer shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                            <Smartphone
                                size={16}
                                className={channels.push ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}
                            />
                            <span
                                className={`text-sm font-bold ${
                                    channels.push
                                        ? 'text-blue-900 dark:text-blue-100'
                                        : 'text-slate-700 dark:text-slate-200'
                                }`}
                            >
                                Push Notification
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5 leading-tight">
                            Instant mobile app push alert to citizen devices
                        </p>
                    </div>
                </label>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium px-1">
                {channels.sms && channels.push
                    ? '✓ Selected: Sending via both SMS Text and Push Notification'
                    : channels.sms
                    ? '✓ Selected: Sending via SMS Text Message only'
                    : channels.push
                    ? '✓ Selected: Sending via Mobile Push Notification only'
                    : '⚠ Please select at least one delivery channel (SMS or Push)'}
            </p>
        </div>
    );
}

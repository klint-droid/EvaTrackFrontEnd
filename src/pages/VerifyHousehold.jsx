import React, { useState } from "react";
import { AlertCircle, CheckCircle2, UserPlus } from "lucide-react";
import RegistrySearch from "../components/verifyHousehold/RegistrySearch";
import ManualEntry from "../components/verifyHousehold/ManualEntry";
import QrScannerModal from "../components/verifyHousehold/QrScannerModal";
import AdmissionModal from "../components/verifyHousehold/AdmissionModal";
import { useVerifyHousehold } from "../hooks/useVerifyHousehold";
import { TableLayout } from "../components/ui/TableLayout";

export default function VerifyHousehold() {
  const [manualModalOpen, setManualModalOpen] = useState(false);

  const {
    setTab,
    query, setQuery,
    searchType, setSearchType,
    results,
    headName, setHeadName,
    householdName, setHouseholdName,
    walkInMembers,
    walkInSaveStatus,
    discardWalkInDraft,
    addWalkInMember, removeWalkInMember, updateWalkInMember,
    lookups,
    contactNumber, setContactNumber,
    message,
    loading,
    centers,
    activeCenterId,
    setActiveCenterId,
    assignmentModal,
    qrModalOpen, setQrModalOpen,
    scannedData,
    memberCount, setMemberCount,
    selectedMembers, setSelectedMembers,
    modalError,
    units,
    selectedUnitId, setSelectedUnitId,
    records,
    handleScan,
    handleSearch,
    handleVerify,
    handleCreate,
    handleConfirmAdmission,
    closeAdmissionModal,
    getHeadName,
    calculateAge,
    getActiveEvacuation,
  } = useVerifyHousehold();

  const headerActions = (
    <button
      type="button"
      onClick={() => setManualModalOpen(true)}
      className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 active:scale-[0.98] transition-all cursor-pointer"
    >
      <UserPlus size={15} />
      <span>On-Site Registration</span>
    </button>
  );

  return (
    <div className="w-full space-y-4 font-sans text-left animate-in fade-in duration-200">
      {/* Feedback Toast */}
      {message && !manualModalOpen && (
        <div
          className={`flex items-center gap-3 p-4 rounded-xl border animate-in zoom-in-95 duration-200 ${
            message.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/60 dark:border-rose-900/60 dark:text-rose-300"
              : "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/60 dark:border-emerald-900/60 dark:text-emerald-300"
          }`}
        >
          {message.type === "error" ? (
            <AlertCircle size={18} />
          ) : (
            <CheckCircle2 size={18} />
          )}
          <span className="text-xs font-bold uppercase tracking-wide">
            {message.text}
          </span>
        </div>
      )}

      {/* Main Screen Layout (stays visible behind pop-up walk-in form) */}
      <TableLayout
        title="Household Verification"
        badgeText="SafeTrack Integrated"
        subtitle="Search demographic registry, verify arriving households by QR pass, or register on-site walk-ins"
        actions={headerActions}
        fixedHeight={false}
      >
        <RegistrySearch
          query={query}
          setQuery={setQuery}
          searchType={searchType}
          setSearchType={setSearchType}
          handleSearch={handleSearch}
          setQrModalOpen={setQrModalOpen}
          loading={loading}
          results={results}
          records={records}
          getHeadName={getHeadName}
          handleVerify={handleVerify}
        />
      </TableLayout>

      {/* Pop-up Walk-In Registration Form */}
      <ManualEntry
        isOpen={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        message={message}
        headName={headName}
        setHeadName={setHeadName}
        householdName={householdName}
        setHouseholdName={setHouseholdName}
        contactNumber={contactNumber}
        setContactNumber={setContactNumber}
        walkInMembers={walkInMembers}
        walkInSaveStatus={walkInSaveStatus}
        onDiscard={discardWalkInDraft}
        addWalkInMember={addWalkInMember}
        removeWalkInMember={removeWalkInMember}
        updateWalkInMember={updateWalkInMember}
        lookups={lookups}
        calculateAge={calculateAge}
        handleCreate={handleCreate}
        loading={loading}
      />

      <QrScannerModal
        qrModalOpen={qrModalOpen}
        setQrModalOpen={setQrModalOpen}
        handleScan={handleScan}
        setTab={setTab}
      />

      <AdmissionModal
        assignmentModal={assignmentModal}
        closeAdmissionModal={closeAdmissionModal}
        modalError={modalError}
        scannedData={scannedData}
        getActiveEvacuation={getActiveEvacuation}
        selectedMembers={selectedMembers}
        setSelectedMembers={setSelectedMembers}
        calculateAge={calculateAge}
        memberCount={memberCount}
        setMemberCount={setMemberCount}
        selectedUnitId={selectedUnitId}
        setSelectedUnitId={setSelectedUnitId}
        units={units}
        loading={loading}
        handleConfirmAdmission={handleConfirmAdmission}
        centers={centers}
        activeCenterId={activeCenterId}
        setActiveCenterId={setActiveCenterId}
      />
    </div>
  );
}

/**
 * Translation Keys Type Definition
 * All translation keys must be defined here for type safety
 */

export type TranslationKeys = {
  // Common UI elements
  common: {
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    create: string;
    add: string;
    search: string;
    filter: string;
    refresh: string;
    export: string;
    import: string;
    settings: string;
    logout: string;
    profile: string;
    notifications: string;
    home: string;
    loading: string;
    success: string;
    error: string;
    warning: string;
    info: string;
    confirm: string;
    viewDetails: string;
    execute: string;
    status: string;
    actions: string;
    name: string;
    description: string;
    createdAt: string;
    updatedAt: string;
    noData: string;
    user: string;
    language: string;
    enable: string;
    disable: string;
    active: string;
    disabled: string;
    yes: string;
    no: string;
    ok: string;
    close: string;
    submit: string;
    reset: string;
    clear: string;
    selectAll: string;
    total: string;
    page: string;
    of: string;
    back: string;
    next: string;
    previous: string;
    copy: string;
    copied: string;
    download: string;
    upload: string;
    preview: string;
    test: string;
    run: string;
    stop: string;
    pause: string;
    resume: string;
    retry: string;
    required: string;
    optional: string;
    default: string;
    custom: string;
    all: string;
    none: string;
    selected: string;
    type: string;
    value: string;
    details: string;
    more: string;
    less: string;
    expand: string;
    collapse: string;
    // Notification dropdown
    noNewNotifications: string;
    viewAllInsightsLink: string;
    // Toast messages
    allNotificationsMarkedRead: string;
    failedToMarkNotifications: string;
    investigationStarted: string;
    investigationCompleted: string;
    failedToStartInvestigation: string;
    insightDismissed: string;
    failedToDismissInsight: string;
    deletedSuccessfully: string;
    savedSuccessfully: string;
    addedSuccessfully: string;
    alertEnabled: string;
    alertDisabled: string;
    metadata: string;
    showingPagination: string;
    setAsDefault: string;
    failedToSetDefault: string;
    failedToLoadDeliveryLogs: string;
    accessDenied: string;
    accessDeniedDesc: string;
    platformAdminOnly: string;
    platformAdminOnlyDesc: string;
    betaLabel: string;
  };

  // Messages (success, error, confirmation)
  messages: {
    // Success
    saveSuccess: string;
    deleteSuccess: string;
    updateSuccess: string;
    createSuccess: string;
    copySuccess: string;
    logoutSuccess: string;
    loginSuccess: string;
    enableSuccess: string;
    disableSuccess: string;
    operationSuccess: string;
    // Error
    saveFailed: string;
    deleteFailed: string;
    updateFailed: string;
    createFailed: string;
    loadFailed: string;
    operationFailed: string;
    networkError: string;
    serverError: string;
    unknownError: string;
    // Confirmation
    confirmDelete: string;
    confirmDisable: string;
    confirmEnable: string;
    confirmLogout: string;
    confirmCancel: string;
    unsavedChanges: string;
    // Info
    noChanges: string;
    pleaseWait: string;
    processing: string;
    // Search
    searchKeywordRequired: string;
    searchingFor: string;
    noSearchResults: string;
    // Theme
    switchedToLight: string;
    switchedToDark: string;
    switchedToAuto: string;
    // Language
    switchedToEnglish: string;
    switchedToChinese: string;
    languageSwitched: string;
    // Read
    markedAsRead: string;
    allMarkedAsRead: string;
    // Clipboard
    copiedToClipboard: string;
    copyFailed: string;
  };

  // Settings page
  settings: {
    title: string;
    subtitle: string;
    savedSuccessfully: string;
    // Appearance
    appearance: string;
    themeMode: string;
    autoModeHint: string;
    switchedToMode: string;
    // Language
    languageRegion: string;
    displayLanguage: string;
    languageChangeHint: string;
    languageChanged: string;
    // Notifications
    notifications: string;
    desktopNotifications: string;
    desktopNotificationsHint: string;
    soundAlerts: string;
    soundAlertsHint: string;
    emailNotifications: string;
    emailNotificationsHint: string;
    // Personalization
    personalization: string;
    myPreferences: string;
    myPreferencesDesc: string;
    customizeDashboard: string;
    // Favorite Metrics
    favoriteMetrics: string;
    inferFromUsage: string;
    favoriteMetricsDesc: string;
    selectFavoriteMetrics: string;
    // Metric names
    metricRevenue: string;
    metricRetention: string;
    metricConversion: string;
    metricDAU: string;
    metricMAU: string;
    metricCost: string;
    metricLTV: string;
    metricChurn: string;
    metricAcquisition: string;
    metricEngagement: string;
    // Time range options
    timeLast24h: string;
    timeLast7Days: string;
    timeLast30Days: string;
    timeThisMonth: string;
    timeThisQuarter: string;
    timeThisYear: string;
    // Chart type options
    chartLine: string;
    chartBar: string;
    chartArea: string;
    chartPie: string;
    chartScatter: string;
    chartTable: string;
    // Color theme options
    themeDefault: string;
    themeColorblind: string;
    themeDark: string;
    themeLight: string;
    // Severity options
    severityLowAbove: string;
    severityMediumAbove: string;
    severityHighAbove: string;
    severityCriticalOnly: string;
    // Digest frequency
    frequencyDaily: string;
    frequencyWeekly: string;
    frequencyNever: string;
    // Default Settings
    defaultSettings: string;
    defaultTimeRange: string;
    defaultTimeRangeTooltip: string;
    defaultGrouping: string;
    defaultGroupingTooltip: string;
    groupGame: string;
    groupRegion: string;
    groupPlatform: string;
    groupChannel: string;
    // Chart Preferences
    chartPreferences: string;
    preferredChartType: string;
    colorTheme: string;
    showDataLabels: string;
    showLegend: string;
    // Notification Settings
    notificationSettings: string;
    anomalyAlerts: string;
    anomalyAlertsTooltip: string;
    minimumSeverity: string;
    minimumSeverityTooltip: string;
    scheduledDigest: string;
    scheduledDigestTooltip: string;
    digestFrequency: string;
    metricChangeAlerts: string;
    metricChangeAlertsTooltip: string;
    changeThreshold: string;
    changeThresholdTooltip: string;
    // Action buttons
    savePreferences: string;
    // Messages
    preferencesLoadFailed: string;
    preferencesSaved: string;
    inferredMetrics: string;
    notEnoughData: string;
    inferFailed: string;
    preferencesSaveFailed: string;
  };

  // Navigation
  nav: {
    dashboard: string;
    chat: string;
    workflows: string;
    executions: string;
    executionHistory: string;
    systemLogs: string;
    queryCache: string;
    automation: string;
    scheduledTasks: string;
    aiMonitors: string;
    analytics: string;
    userManagement: string;
    users: string;
    userList: string;
    permissions: string;
    systemSettings: string;
    database: string;
    llmConfigs: string;
    embeddingConfigs: string;
    knowledgeBase: string;
    customer360: string;
    customer360View: string;
    customer360Config: string;
    webhooks: string;
    insights: string;
    admin: string;
    privacyAudit: string;
    memory: string;
    memoryUnclassified: string;
    memoryStaleDated: string;
    actionAudit: string;
    documentIntelligence: string;
    kycCases: string;
    vectorIndex: string;
    insightvexQuery: string;
    insightvexChat: string;
    aiTools: string;
    knowledge: string;
    analyticsAndLogs: string;
    accessAndAudit: string;
    system: string;
    listenme: string;
    listenmeTasks: string;
    listenmeFeedback: string;
    listenmeSettings: string;
    /** LTC industry-pack sidebar group label (Phase 4.9). */
    ltc?: string;
    ltcResidents?: string;
    ltcIncidents?: string;
    ltcHighStress?: string;
    /** Interview Knowledge review page (E5 Task 5.8) sidebar label. */
    ltcInterviews?: string;
    license: string;
    messaging: string;
    channelvex: string;
    docReview: string;
    documentsKnowledge: string;
    tutorEducation?: string;
    kbObservability?: string;
    kbRetrievalConfig?: string;
    tutorImages?: string;
    tenantUsage?: string;
    // Phase 3 Lane E — admin pages for visibility (spec §四 / impl §4.6.5)
    agentTurns?: string;
    systemResilience?: string;
    intentRouting?: string;
  };

  // Dashboard
  dashboard: {
    title: string;
    subtitle: string;
    overview: string;
    totalWorkflows: string;
    activeWorkflows: string;
    totalExecutions: string;
    successfulExecutions: string;
    runningExecutions: string;
    avgExecutionTime: string;
    successRate: string;
    quickActions: string;
    recentActivity: string;
    systemNotification: string;
    viewWorkflowList: string;
    viewChartAnalysis: string;
    increaseFromLastWeek: string;
    fasterThanLastWeek: string;
    executionTrend: string;
    successRateDistribution: string;
    executionStatus: string;
    success: string;
    failed: string;
    running: string;
    dataRefreshed: string;
    dataExported: string;
    exportingData: string;
    systemAlert: string;
    workflowsNeedAttention: string;
    pendingUserApprovals: string;
    executionCount: string;
    lastExecution: string;
    avgTime: string;
    normal: string;
    idle: string;
    executing: string;
    executionSuccessful: string;
    workflowList: string;
    searchWorkflows: string;
    searching: string;
    totalRecords: string;
    // Date picker placeholders
    startDate: string;
    endDate: string;
    // Quick action card descriptions
    manageAllWorkflows: string;
    viewExecutionRecords: string;
    deepDataAnalysis: string;
    manageSystemUsers: string;
    // Status labels
    currentlyRunning: string;
    // Time units
    seconds: string;
    neverExecuted: string;
    loadFailed: string;
  };

  // AI Native Dashboard Components
  aiDashboard: {
    // MyMetricsCard
    myMetrics: string;
    refreshMetrics: string;
    configureFavoriteMetrics: string;
    noFavoriteMetrics: string;
    configureMetrics: string;
    anomaliesDetected: string;
    // Metric labels
    metricLabels: {
      revenue: string;
      retention: string;
      conversion: string;
      dau: string;
      mau: string;
      cost: string;
      ltv: string;
      churn: string;
      acquisition: string;
      engagement: string;
    };
    // TodayInsightsCard
    todaysInsights: string;
    refresh: string;
    viewAll: string;
    viewAllInsights: string;
    noActiveInsights: string;
    newToday: string;
    critical: string;
    high: string;
    medium: string;
    low: string;
    // RecommendedQueriesCard
    recommendedQueries: string;
    refreshRecommendations: string;
    noRecommendations: string;
    useMoreForRecommendations: string;
    // Recommendation types
    basedOnFavorites: string;
    anomalyDetected: string;
    timeBasedPattern: string;
    suggestedFollowUp: string;
    // Insights page
    insights: string;
    insightsSubtitle: string;
    activeInsights: string;
    investigate: string;
    dismiss: string;
    resolve: string;
    filterBySeverity: string;
    filterByType: string;
    filterByStatus: string;
    clearFilters: string;
    selectedCount: string;
    bulkDismiss: string;
    bulkResolve: string;
    // Insight types
    anomaly: string;
    trend: string;
    threshold: string;
    recommendation: string;
    scheduled: string;
    // Insight statuses
    active: string;
    investigating: string;
    dismissed: string;
    resolved: string;
    // Quick Actions
    quickActions: string;
    frequentlyUsed: string;
    suggestedNext: string;
    // Chat page
    conversations: string;
    newConversation: string;
    noConversationsYet: string;
    selectOrCreateConversation: string;
    welcomeToAiChat: string;
    askQuestionsAboutData: string;
    startConversation: string;
    startTypingToBegin: string;
    typeYourQuestion: string;
    send: string;
    deleteSession: string;
    deleteSessionConfirm: string;
    readyToInvestigate: string;
    askQuestionsAboutInsight: string;
    investigatingInsight: string;
    // Chat page - additional translations
    newChat: string;
    loadSessionsError: string;
    createSessionError: string;
    deleteSessionError: string;
    sendMessageError: string;
    chatProcessingError: string;
    changeWorkflow: string;
    workflowUpdated: string;
    workflowUpdateFailed: string;
    // Privacy mode labels
    privacyZeroData: string;
    privacySummaryOnly: string;
    privacyFullAi: string;
    // Workflow Selector
    selectWorkflow: string;
    select: string;
    searchWorkflows: string;
    noWorkflowsMatching: string;
    noWorkflowsAvailable: string;
    current: string;
    noDescription: string;
    // Enhanced Chat UI
    howCanIHelp: string;
    askAnythingAboutData: string;
    tryAsking: string;
    thinking: string;
    toSend: string;
    forNewLine: string;
    processing: string;
    regenerate: string;
    helpful: string;
    notHelpful: string;
    today: string;
    yesterday: string;
    last7Days: string;
    older: string;
    // Suggested prompts
    noSuggestionsYet: string;
    basedOnHistory: string;
    askedTimes: string;
    // Privacy notices
    privacyModeZeroData: string;
    privacyModeSummaryOnly: string;
    privacyModeRestricted: string;
    privacyNoticeZeroData: string;
    privacyNoticeSummaryOnly: string;
    privacyAccessDenied: string;
    privacyContactAdmin: string;
    databaseNotConfigured: string;
    databaseNotConfiguredHint: string;
    // Knowledge Base
    kbReferences: string;
    kbNoEvidence: string;
    kbConfidenceHigh: string;
    kbConfidenceMedium: string;
    kbConfidenceLow: string;
    // Question Enrichment Modal
    followUpDetected: string;
    useOriginal: string;
    sendEnrichedQuestion: string;
    confidence: string;
    referencedPreviousQuery: string;
    detectedKeywords: string;
    yourOriginalQuestion: string;
    enrichedQuestionWithContext: string;
    aiAnalysis: string;
    done: string;
    // Enrichment issue warnings
    enrichmentIssueDetected: string;
    enrichmentDuplicationWarning: string;
    enrichmentMixedLanguageWarning: string;
    enrichmentOverEnrichedWarning: string;
    // Follow-up type labels
    followUpTypeTimeRefinement: string;
    followUpTypeTimeRefinementDesc: string;
    followUpTypeDimensionRefinement: string;
    followUpTypeDimensionRefinementDesc: string;
    followUpTypeCausality: string;
    followUpTypeCausalityDesc: string;
    followUpTypeActionRequest: string;
    followUpTypeActionRequestDesc: string;
    followUpTypeComparison: string;
    followUpTypeComparisonDesc: string;
    followUpTypeClarification: string;
    followUpTypeClarificationDesc: string;
    followUpTypeNewQuestion: string;
    followUpTypeNewQuestionDesc: string;
    topics: string;
    // Chat page additional
    newConversationDefault: string;
    noResponseReceived: string;
    actionHistoryProposal: string;
  };

  // Insights
  insights: {
    title: string;
    subtitle: string;
    refresh: string;
    // Severity
    critical: string;
    high: string;
    medium: string;
    low: string;
    // Types
    anomaly: string;
    trend: string;
    threshold: string;
    recommendation: string;
    scheduled: string;
    // Status
    active: string;
    investigating: string;
    dismissed: string;
    resolved: string;
    archived: string;
    // Columns
    severity: string;
    insight: string;
    source: string;
    workflow: string;
    metric: string;
    detected: string;
    status: string;
    actions: string;
    // Actions
    investigate: string;
    dismiss: string;
    dismissSelected: string;
    clearSelection: string;
    // Filters
    filters: string;
    type: string;
    startDate: string;
    endDate: string;
    clearFilters: string;
    // Messages
    loadError: string;
    startingInvestigation: string;
    investigationStarted: string;
    investigationCompleted: string;
    investigationError: string;
    insightDismissed: string;
    dismissError: string;
    bulkDismissSuccess: string;
    bulkDismissError: string;
    // Other
    selected: string;
    totalInsights: string;
    noInsightsFound: string;
    // RCA (Root Cause Analysis)
    knowledgeEnhancedRca: string;
    aiAnalysis: string;
    noRcaData: string;
    knowledgeEnhanced: string;
    docsUsed: string;
    rootCauses: string;
    recommendedActions: string;
    relatedDocuments: string;
  };

  // Workflows
  workflows: {
    title: string;
    subtitle: string;
    createWorkflow: string;
    workflowName: string;
    workflowType: string;
    category: string;
    department: string;
    active: string;
    inactive: string;
    running: string;
    idle: string;
    noWorkflows: string;
    noWorkflowsDesc: string;
    workflowDetails: string;
    basicInfo: string;
    performanceMetrics: string;
    successRateAnalysis: string;
    workflowCreatedSuccessfully: string;
    enterWorkflowName: string;
    enterWorkflowDescription: string;
    selectWorkflowType: string;
    chatbot: string;
    dataAnalysis: string;
    automationProcess: string;
    // Actions
    addWorkflow: string;
    train: string;
    updated: string;
    // Confirm messages
    deleteTitle: string;
    deleteConfirm: string;
    deleteCannotUndo: string;
    deleteSuccess: string;
    deleteFailed: string;
    fetchFailed: string;
    networkError: string;
    // Alert messages
    notice: string;
    // Workflow detail page
    workflowInfo: string;
    executionCount: string;
    lastExecuted: string;
    trainingMode: string;
    trainingModeFlowId: string;
    editWorkflow: string;
    backToWorkflows: string;
    workflowNotFound: string;
    workflowUpdated: string;
    workflowFetchFailed: string;
    workflowUpdateFailed: string;
    usingDefaultConnection: string;
    enabled: string;
    disabled: string;
    // Form labels
    activeStatus: string;
    dbConnectionTooltip: string;
    useDefaultConnection: string;
    defaultLabel: string;
    enableTrainingMode: string;
    enableTrainingModeDesc: string;
    trainingModeFlowIdLabel: string;
    trainingModeFlowIdRequired: string;
    trainingModeFlowIdInvalid: string;
    trainingModeFlowIdDesc: string;
    llmPreProcessing: string;
    enableLlmPreProcess: string;
    enableLlmPreProcessDesc: string;
    llmConfiguration: string;
    llmConfigTooltip: string;
    selectLlmConfig: string;
    selectLlmConfigRequired: string;
    customPreProcessPrompt: string;
    customPreProcessPromptDesc: string;
    customPreProcessPromptPlaceholder: string;
    llmAssistantMode: string;
    configRequired: string;
    configRequiredLlm: string;
    configRequiredDb: string;
    configRequiredBoth: string;
    enableAssistantMode: string;
    enableAssistantModeDesc: string;
    customDecomposePrompt: string;
    customDecomposePromptDesc: string;
    customDecomposePromptPlaceholder: string;
    // Execution Engine section
    executionEngine: string;
    runtimeMode: string;
    runtimeModeFlowise: string;
    runtimeModeNative: string;
    runtimeModeDesc: string;
    nativePipeline: string;
    nativePipelineDesc: string;
    nativePipelinePlaceholder: string;
    nativePipelineUserMode: string;
    nativePipelineEngineerMode: string;
    sqlGenerationLlm: string;
    sqlGenerationLlmDesc: string;
    sqlCorrectionLlm: string;
    sqlCorrectionLlmDesc: string;
    guidelineGenerationLlm: string;
    guidelineGenerationLlmDesc: string;
    useDefaultLlm: string;
    embeddingModel: string;
    embeddingModelDesc: string;
    embeddingVectorSize: string;
    embeddingVectorSizeDesc: string;
    embeddingModelWarning: string;
    saveChanges: string;
    categoryPlaceholder: string;
    workflowNameRequired: string;
    // Privacy & Security section
    configureWorkflowSettings: string;
    privacyAndSecurity: string;
    dataSensitivityLevel: string;
    dataSensitivityTooltip: string;
    dataSensitivityHint: string;
    privacyMode: string;
    privacyModeTooltip: string;
    logAiAccess: string;
    logAiAccessHint: string;
    showPrivacyWarning: string;
    showPrivacyWarningHint: string;
    // Privacy mode selector
    privacyModeZeroDataName: string;
    privacyModeZeroDataDesc: string;
    privacyModeSummaryOnlyName: string;
    privacyModeSummaryOnlyDesc: string;
    privacyModeFullAiName: string;
    privacyModeFullAiDesc: string;
    privacyModeDefault: string;
    privacyModeRestricted: string;
    privacyModeNotAllowedFor: string;
    privacyModeCurrentNotAllowed: string;
    privacyModeSelectAllowed: string;
    // Privacy warning modal
    privacyWarningTitle: string;
    privacyWarningReducingLevel: string;
    privacyWarningWorkflow: string;
    privacyWarningCurrent: string;
    privacyWarningNew: string;
    privacyWarningRiskWarnings: string;
    privacyWarningFullAiAccess: string;
    privacyWarningSensitiveData: string;
    privacyWarningConflictSensitivity: string;
    privacyWarningSummaryStats: string;
    privacyWarningAcknowledge: string;
    privacyWarningCancel: string;
    privacyWarningConfirm: string;
    // Privacy config summary
    privacyConfigSummary: string;
    privacyConfigLoadFailed: string;
    privacyConfigNonCompliant: string;
    privacyConfigModeNotAllowed: string;
    privacyConfigCompliant: string;
    privacyConfigNonCompliantLabel: string;
    privacyConfigEnabled: string;
    privacyConfigDisabled: string;
    privacyConfigAllowedModesFor: string;
    privacyConfigAiAccessCount: string;
    privacyConfigLast7Days: string;
    privacyConfigDenied: string;
    // Data sensitivity selector
    sensitivityPublicName: string;
    sensitivityPublicDesc: string;
    sensitivityInternalName: string;
    sensitivityInternalDesc: string;
    sensitivityConfidentialName: string;
    sensitivityConfidentialDesc: string;
    sensitivitySecretName: string;
    sensitivitySecretDesc: string;
    // Create workflow page
    createFailed: string;
    workflowCreated: string;
    backToWorkflowList: string;
    addNewWorkflow: string;
    addNewWorkflowSubtitle: string;
    workflowDetailsTitle: string;
    workflowIdLabel: string;
    workflowIdRequired: string;
    workflowIdInvalidFormat: string;
    workflowIdHint: string;
    runtimeModeLabel: string;
    runtimeModeHint: string;
    nativePipelineLabel: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    categoryLabel: string;
    categoryPlaceholderExamples: string;
    departmentLabel: string;
    departmentPlaceholderExamples: string;
    activeStatusLabel: string;
    activeStatusHint: string;
    activeLabel: string;
    inactiveLabel: string;
    trainingModeOptional: string;
    enableTrainingModeLabel: string;
    trainingModeHint: string;
    enabledLabel: string;
    disabledLabel: string;
    trainingModeFlowIdHint: string;
    pdfUploadOptional: string;
    acceptPdfUploadLabel: string;
    acceptPdfUploadHint: string;
    addWorkflowButton: string;
    workflowNamePlaceholder: string;
    // Execute workflow page (keys that don't duplicate above)
    executeWorkflow: string;
    trainingModeTitle: string;
    trainingModeSubtitle: string;
    executeSubtitle: string;
    errorLabel: string;
    inputTitle: string;
    operationType: string;
    operationTypeRequired: string;
    createOperation: string;
    deleteOperation: string;
    readOperation: string;
    questionLabel: string;
    questionRequired: string;
    questionPlaceholder: string;
    fetchGuidelines: string;
    fetchGuidelinesLoading: string;
    answerLabel: string;
    answerRequired: string;
    answerPlaceholder: string;
    viewAllGuidelines: string;
    viewAllGuidelinesLoading: string;
    executing: string;
    createKnowledgeEntry: string;
    textInputTab: string;
    questionOrCommand: string;
    questionOrCommandRequired: string;
    questionOrCommandPlaceholder: string;
    checkingCache: string;
    pdfUploadTab: string;
    pdfFileUpload: string;
    pdfFileUploadDesc: string;
    pdfOnlyError: string;
    pdfSizeError: string;
    clickOrDragPdf: string;
    clickOrDragPdfSupport: string;
    processingPdf: string;
    uploadNewPdf: string;
    pdfFilesTab: string;
    uploadedPdfFiles: string;
    refreshPdfFiles: string;
    refreshLabel: string;
    loadingPdfFiles: string;
    noPdfFiles: string;
    uploadFirstPdf: string;
    fileNameColumn: string;
    fileIdColumn: string;
    sizeColumn: string;
    uploadedByColumn: string;
    updatedAtColumn: string;
    actionsColumn: string;
    replaceButton: string;
    deleteButton: string;
    deletePdfTitle: string;
    deletePdfContent: string;
    cancelButton: string;
    assistantModeExecution: string;
    completedStatus: string;
    errorStatus: string;
    decomposingStatus: string;
    executingTasksStatus: string;
    generatingReportStatus: string;
    decomposeStep: string;
    decomposeStepDesc: string;
    executeTasksStep: string;
    runSubQueries: string;
    aggregateStep: string;
    aggregateStepDesc: string;
    doneStep: string;
    doneStepDesc: string;
    subTasksList: string;
    rowsLabel: string;
    addToScheduleTooltip: string;
    setAsMonitorTooltip: string;
    viewDataLabel: string;
    loadDataFailed: string;
    showingRange: string;
    executionError: string;
    dataVisualization: string;
    analysisReport: string;
    executionIdLabel: string;
    statusLabel: string;
    completedAtLabel: string;
    viewFullDetails: string;
    executionSuccessful: string;
    viewDetails: string;
    llmPreProcessApplied: string;
    originalQuestion: string;
    processedQuestion: string;
    llmPreProcessInfo: string;
    yourQuestion: string;
    resultLabel: string;
    foundGuidelines: string;
    guidelineTag: string;
    userQuestionLabel: string;
    conditionLabel: string;
    actionSqlHint: string;
    userAnswer: string;
    noContentHint: string;
    operationCompleted: string;
    operationCompletedDesc: string;
    unsupportedQuery: string;
    unsupportedQueryDesc: string;
    totalRowsLabel: string;
    chatIdLabel: string;
    dbQueryResult: string;
    fetchingData: string;
    fetchingDataDesc: string;
    viewSqlQuery: string;
    sqlExecutionError: string;
    cachedQueryFound: string;
    questionAskedBefore: string;
    cachedQueryDesc: string;
    previousQueryTime: string;
    executedBy: string;
    cachedSql: string;
    useCachedSql: string;
    sendToAi: string;
    replacePdfFile: string;
    replacingFile: string;
    currentFile: string;
    fileIdLabel: string;
    replaceFileWarning: string;
    replacePdfButton: string;
    addToScheduleTitle: string;
    taskNameLabel: string;
    taskNameRequired: string;
    taskNamePlaceholder: string;
    descriptionLabel2: string;
    descriptionPlaceholder2: string;
    taskQueryLabel: string;
    repeatLabel: string;
    onceOption: string;
    dailyOption: string;
    weeklyOption: string;
    monthlyOption: string;
    executionTimeLabel: string;
    executionTimeRequired: string;
    dayOfWeekLabel: string;
    dayOfWeekRequired: string;
    sundayOption: string;
    mondayOption: string;
    tuesdayOption: string;
    wednesdayOption: string;
    thursdayOption: string;
    fridayOption: string;
    saturdayOption: string;
    dayOfMonthLabel: string;
    dayOfMonthRequired: string;
    enableSchedule: string;
    createScheduleButton: string;
    // Messages
    pdfProcessTimeout: string;
    startingDelete: string;
    deletingPdf: string;
    pdfDeleteSuccess: string;
    networkErrorRetry: string;
    selectPdfFile: string;
    uploadingPdf: string;
    processingPdfUpdate: string;
    pollPdfStatus: string;
    fetchWorkflowFailed: string;
    dataFetchSuccess: string;
    sqlExecutionFailed: string;
    workflowExecuteSuccess: string;
    executionFailed: string;
    noGuidelinesFound: string;
    fetchGuidelinesFailed: string;
    guidelineDeleteSuccess: string;
    deleteFailedMsg: string;
    enterAtLeastOneHint: string;
    trainingModeSuccess: string;
    assistantModeComplete: string;
    taskScheduledSuccess: string;
    createScheduledTaskFailed: string;
    replacing: string;
    // Execute workflow additional keys
    processingPdfElapsed: string;
    deletingPdfFromKnowledgeBase: string;
    pdfDeletedSuccess: string;
    pleaseSelectPdfFile: string;
    pdfUpdatedSuccess: string;
    fetchWorkflowInfoFailed: string;
    dataFetchedSuccess: string;
    workflowExecutedSuccess: string;
    executedWithCachedSql: string;
    guidelineDeletedSuccess: string;
    pleaseEnterAtLeastOneHint: string;
    trainingModeExecutedSuccess: string;
    processingPdfChars: string;
    pdfProcessedSuccess: string;
    assistantModeExecutionCompleted: string;
    failedToCreateScheduledTask: string;
    executeWorkflowSubtitle: string;
    inputLabel: string;
    pleaseSelectOperationType: string;
    createAddKnowledge: string;
    deleteRemoveKnowledge: string;
    readViewKnowledge: string;
    pleaseEnterQuestion: string;
    clickToLoadGuidelinesForDeletion: string;
    answerSqlHintLabel: string;
    pleaseEnterAnswerOrSqlHint: string;
    answerSqlHintPlaceholder: string;
    clickToRetrieveAllKnowledgeEntries: string;
    executingEllipsis: string;
    textInput: string;
    pleaseEnterQuestionOrCommand: string;
    checkingCacheEllipsis: string;
    executeWorkflowButton: string;
    pdfUpload: string;
    pdfFileUploadDescription: string;
    onlyPdfFilesAllowed: string;
    pdfMustBeSmallerThan20MB: string;
    clickOrDragPdfToUpload: string;
    singlePdfUploadLimit: string;
    processingPdfEllipsis: string;
    pdfFilesList: string;
    managePdfFilesDescription: string;
    loadingPdfFilesEllipsis: string;
    noPdfFilesUploadedYet: string;
    fileName: string;
    fileId: string;
    sizeLabel: string;
    uploadedBy: string;
    updatedAt: string;
    deletePdfFile: string;
    deletePdfConfirm: string;
    decomposing: string;
    executingTasks: string;
    generatingReport: string;
    breakingDownQuery: string;
    generateReportDesc: string;
    viewResultsDesc: string;
    addToSchedule: string;
    setAsMonitor: string;
    viewData: string;
    failedToLoadData: string;
    rowRangeOf: string;
    completedAt: string;
    llmPreProcessingApplied: string;
    originalLabel: string;
    processedLabel: string;
    questionProcessedNoModifications: string;
    foundGuidelinesCount: string;
    guidelineNumber: string;
    actionSqlHintLabel: string;
    userAnswerLabel: string;
    useGuidelineNumberToDelete: string;
    trainingModeOperationSuccess: string;
    // Engineer Harness
    harnessToggleLabel: string;
    harnessToggleDescription: string;
    harnessReportTitle: string;
    harnessCheckTableCoverage: string;
    harnessCheckSqlExecution: string;
    harnessCheckRoundTrip: string;
    harnessCheckSpecificity: string;
    harnessCheckJoinConsistency: string;
    harnessStatusPass: string;
    harnessStatusWarn: string;
    harnessStatusFail: string;
    harnessAcceptStore: string;
    harnessRetry: string;
    harnessEdit: string;
    harnessSaveEdited: string;
    harnessConditionLabel: string;
    harnessSqlPatternLabel: string;
    harnessSqlExampleLabel: string;
    harnessOverallPass: string;
    harnessOverallWarn: string;
    harnessOverallFail: string;
    harnessRetryExhausted: string;
    harnessAccepted: string;
    unsupportedQueryDescription: string;
    totalRowsCount: string;
    databaseQueryResult: string;
    fetchingDataFromDatabase: string;
    pleaseWaitRetrievingData: string;
    itemRangeOf: string;
    cachedSqlDescription: string;
    executedByLabel: string;
    cachedSqlLabel: string;
    useCachedSqlFaster: string;
    sendToAiFresh: string;
    currentFileLabel: string;
    fileIdRemainsSameAfterReplacement: string;
    clickOrDragNewPdfToReplace: string;
    newPdfWillReplaceKeepingFileId: string;
    replacingEllipsis: string;
    pleaseEnterTaskName: string;
    enterTaskName: string;
    optionalDescription: string;
    pleaseSelectTime: string;
    pleaseSelectDay: string;
    pleaseSelectDate: string;
    sunday: string;
    monday: string;
    tuesday: string;
    wednesday: string;
    thursday: string;
    friday: string;
    saturday: string;
    enableScheduleLabel: string;
    // HintList component keys
    failedToFetchTables: string;
    noDatabaseConnection: string;
    sqlHints: string;
    hintNumber: string;
    selectTableColumns: string;
    hintTextLabel: string;
    hintTextPlaceholder: string;
    validatingReferences: string;
    tableNotFoundInDb: string;
    columnNotFoundInTable: string;
    allReferencesValidated: string;
    addHint: string;
    // GuidelinesList component keys
    columnLabel: string;
    typeLabel: string;
    nullableLabel: string;
    refresh: string;
    deleteGuidelineConfirm: string;
    hintsLabel: string;
    referencedTables: string;
    metadataNotAvailable: string;
    deleteGuidelineInfo: string;
    // ColumnSelector component keys
    failedToFetchColumns: string;
    selectTablePlaceholder: string;
    selectAll: string;
    clearTable: string;
    noColumnsFound: string;
    tablesSelectedHint: string;
    selectedColumnsSummary: string;
    // Database term labels (ColumnSelector/GuidelinesList tooltips)
    primaryKey: string;
    foreignKey: string;
    nullableNull: string;
    nullableNotNull: string;
    // Embed building banner
    embedBuildingTitle: string;
    embedBuildingDesc: string;
    embedBuildingTimeout: string;
  };

  // Executions
  executions: {
    title: string;
    executionHistory: string;
    executionTime: string;
    completedAt: string;
    pending: string;
    completed: string;
    failed: string;
    noExecutions: string;
    // Additional fields
    subtitle: string;
    executionId: string;
    workflowId: string;
    running: string;
    source: string;
    usedCacheTooltip: string;
    cache: string;
    ai: string;
    question: string;
    view: string;
    noRecords: string;
    noRecordsDesc: string;
    goToWorkflows: string;
    totalExecutions: string;
    fetchFailed: string;
    networkError: string;
    // Execution detail page
    executionDetails: string;
    success: string;
    backToHistory: string;
    executionNotFound: string;
    cachedSql: string;
    aiGenerated: string;
    usedCachedSql: string;
    usedCachedSqlDesc: string;
    cachedFromExecution: string;
    basicInfo: string;
    user: string;
    startedAt: string;
    input: string;
    executionResult: string;
    dataVisualization: string;
    totalRows: string;
    dbQueryResult: string;
    fetchingData: string;
    fetchingDataDesc: string;
    viewSqlQuery: string;
    sqlExecutionError: string;
    sqlExecutionFailed: string;
    showingRange: string;
    errorMessage: string;
    metadata: string;
  };

  // Analytics
  analytics: {
    title: string;
    subtitle: string;
    dataAnalysis: string;
    performance: string;
    trends: string;
    reports: string;
    // Overview stats
    totalWorkflows: string;
    totalExecutions: string;
    successRate: string;
    successfulExecutions: string;
    failedExecutions: string;
    avgExecutionTime: string;
    // Chart titles
    executionTrends: string;
    successRateDistribution: string;
    topWorkflowsByExecutions: string;
    // Chart labels
    completed: string;
    failed: string;
    total: string;
    status: string;
    executions: string;
    // Table columns
    user: string;
    workflow: string;
    executionTime: string;
    createdAt: string;
    action: string;
    view: string;
    success: string;
    // Recent activity
    recentActivity: string;
    noActivityRecords: string;
    noWorkflowData: string;
    // Error messages
    fetchFailed: string;
    endpointNotAvailable: string;
    loadFailed: string;
  };

  // Users
  users: {
    title: string;
    subtitle: string;
    totalUsers: string;
    createUser: string;
    userName: string;
    email: string;
    role: string;
    admin: string;
    supervisor: string;
    user: string;
    lastLogin: string;
    noUsers: string;
    analyst: string;
    viewer: string;
    // Role descriptions
    supervisorDescription: string;
    adminDescription: string;
    analystDescription: string;
    viewerDescription: string;
    emailVerified: string;
    verified: string;
    notVerified: string;
    searchPlaceholder: string;
    showingRange: string;
    // Create/Edit user page
    createUserTitle: string;
    editUserTitle: string;
    backToUsers: string;
    noManagePermission: string;
    fetchRolesFailed: string;
    loadRolesFailed: string;
    // Validation messages
    emailRequired: string;
    passwordRequired: string;
    passwordMinLength: string;
    passwordMismatch: string;
    emailInvalid: string;
    // Form labels
    name: string;
    namePlaceholder: string;
    password: string;
    passwordPlaceholder: string;
    confirmPassword: string;
    confirmPasswordPlaceholder: string;
    emailVerifiedLabel: string;
    emailVerifiedHint: string;
    roles: string;
    noRolesAvailable: string;
    rolesHint: string;
    // Actions
    createUserAction: string;
    saveChanges: string;
    // Messages
    createUserFailed: string;
    userCreated: string;
    updateUserFailed: string;
    userUpdated: string;
    deleteUserFailed: string;
    userDeleted: string;
    confirmDeleteUser: string;
    // Edit user page
    userId: string;
    passwordUnchanged: string;
    passwordKeepHint: string;
    // Metadata
    metadataTitle: string;
    userNotFound: string;
    fetchUserFailed: string;
    loadDataFailed: string;
    // Workflow permissions
    workflowPermissions: string;
    viewPerm: string;
    executePerm: string;
    editPerm: string;
    never: string;
    // Permission
    noPermission: string;
    noPermissionDesc: string;
  };

  // Permissions
  permissions: {
    title: string;
    subtitle: string;
    totalPermissions: string;
    forWorkflow: string;
    managePermissions: string;
    canExecute: string;
    canView: string;
    canEdit: string;
    noPermissions: string;
    // Additional fields
    noManagePermission: string;
    selectWorkflow: string;
    workflowPermissions: string;
    addPermission: string;
    allUsersHavePermissions: string;
    allUsersHavePermissionsDesc: string;
    roles: string;
    view: string;
    execute: string;
    edit: string;
    training: string;
    selectUser: string;
    pleaseSelect: string;
    viewPermission: string;
    executePermission: string;
    editPermission: string;
    trainingModePermission: string;
    backToDashboard: string;
    allUsersAlreadyHavePermission: string;
    // Messages
    fetchWorkflowsFailed: string;
    fetchPermissionsFailed: string;
    fetchUsersFailed: string;
    selectWorkflowFirst: string;
    selectUserFirst: string;
    addFailed: string;
    addSuccess: string;
    updateFailed: string;
    updateSuccess: string;
    deleteTitle: string;
    deleteConfirm: string;
    deleteFailed: string;
    deleteSuccess: string;
    // Permission
    noPermission: string;
    noPermissionDesc: string;
    // Monitoring Permissions Tab
    workflowTab: string;
    monitoringTab: string;
    monitoringCreate: string;
    monitoringViewAll: string;
    monitoringEditAll: string;
    monitoringExecute: string;
    monitoringDelete: string;
    resetToDefault: string;
    resetToDefaultConfirm: string;
    resetSuccess: string;
    resetFailed: string;
    roleDefault: string;
    customPermissions: string;
    monitoringPermissionsTitle: string;
    monitoringPermissionsSubtitle: string;
    monitoringPermissionsInfo: string;
    monitoringPermissionsDesc: string;
    canCreateLabel: string;
    canViewAllLabel: string;
    totalUsers: string;
    usersTotal: string;
    noUsers: string;
    noMonitoringUsers: string;
    // Feature Permissions Tab
    featuresTab: string;
    selectFeature: string;
    featurePermissionsInfo: string;
    featurePermissionsDesc: string;
    permissionsLabel: string;
    status: string;
    adminAccess: string;
    granted: string;
    noAccess: string;
    manage: string;
    hasAccess: string;
    canManageLabel: string;
    revokePermission: string;
    revokePermissionConfirm: string;
    revokeSuccess: string;
    revokeFailed: string;
    // Feature Permission 6-flag matrix
    featurePermissionsTitle: string;
    featurePermissionsSubtitle: string;
    canViewLabel: string;
    canEditLabel: string;
    canDeleteLabel: string;
    canExecuteLabel: string;
    addUserToFeature: string;
    grantAll: string;
    revokeAll: string;
    bulkUpdateSuccess: string;
    bulkUpdateFailed: string;
    featureFilter: string;
    allFeatures: string;
    notApplicable: string;
    // Feature names
    featureAiChat: string;
    featureDocreview: string;
    featureKnowledgeBase: string;
    featureListenme: string;
    featureChannelvex: string;
    featureMonitoring: string;
    featureInsightvexQuery: string;
    featureAnalytics: string;
    featureVectorMaintenance: string;
    featurePrivacyAudit: string;
    // Tenant-admin / platform-only notices
    platformOnlyFeature: string;
    monitoringPlatformOnly: string;
    // Phase 7 — industry-controlled features
    industryControlled: string;
    industryControlledTooltip: string;
  };

  // Theme
  theme: {
    light: string;
    dark: string;
    auto: string;
  };

  // Notifications
  notifications: {
    title: string;
    markAllRead: string;
    noNotifications: string;
    newWorkflow: string;
    executionComplete: string;
    executionFailed: string;
    userJoined: string;
    // Monitoring alerts
    monitoringAlerts: string;
    unread: string;
    noAlerts: string;
    noAlertsHint: string;
    monitor: string;
    viewDetails: string;
    // Delete alerts
    deleteAllRead: string;
    deleteOlderThan: string;
    deletedAlerts: string;
    alertDeleted: string;
    noAlertsToDelete: string;
    deleteError: string;
  };

  // Database Connections
  database: {
    title: string;
    addConnection: string;
    editConnection: string;
    connectionName: string;
    databaseType: string;
    host: string;
    port: string;
    databaseName: string;
    username: string;
    password: string;
    testConnection: string;
    testSuccess: string;
    testFailed: string;
    setDefault: string;
    isDefault: string;
    noConnections: string;
    deleteConfirm: string;
    connectionRequired: string;
    executingSql: string;
    sqlQuery: string;
    queryResult: string;
    noDefaultDb: string;
    // Oracle-specific
    serviceName: string;
    sid: string;
    // Snowflake-specific
    account: string;
    warehouse: string;
    schema: string;
    role: string;
    // Azure SQL / Security options
    securityOptions: string;
    encrypt: string;
    encryptHint: string;
    trustServerCertificate: string;
    trustServerCertificateHint: string;
    // Google Sheets specific
    serviceAccountJson: string;
    serviceAccountJsonRequired: string;
    serviceAccountJsonTooltip: string;
    shareWithServiceAccount: string;
    spreadsheetId: string;
    spreadsheetIdRequired: string;
    spreadsheetIdTooltip: string;
    worksheetName: string;
    worksheetNameTooltip: string;
    headerRow: string;
    headerRowTooltip: string;
    // Salesforce specific
    salesforceInstanceUrl: string;
    salesforceInstanceUrlTooltip: string;
    salesforceClientId: string;
    salesforceClientSecret: string;
    salesforceSecurityToken: string;
    salesforceSecurityTokenTooltip: string;
    // HubSpot specific
    hubspotAccessToken: string;
    hubspotAccessTokenRequired: string;
    hubspotAccessTokenTooltip: string;
    hubspotQueryInfo: string;
    // Permission
    noPermission: string;
    noPermissionDesc: string;
    // Page subtitle and stats
    subtitle: string;
    totalConnections: string;
    databaseTypes: string;
    connectionsConfigured: string;
    configureConnection: string;
    // Oracle tooltips
    oracleServiceNameTooltip: string;
    oracleSidTooltip: string;
    // Snowflake tooltips and placeholders
    snowflakeAccountTooltip: string;
    snowflakeAccountPlaceholder: string;
    snowflakeWarehouseTooltip: string;
    snowflakeWarehousePlaceholder: string;
    snowflakeSchemaTooltip: string;
    snowflakeSchemaPlaceholder: string;
    snowflakeRoleTooltip: string;
    snowflakeRolePlaceholder: string;
  };

  // AI Monitoring
  monitoring: {
    title: string;
    createMonitor: string;
    setAsMonitor: string;
    monitorName: string;
    monitorNamePlaceholder: string;
    originalQuestion: string;
    sqlQuery: string;
    // List page
    loadFailed: string;
    monitorPausedMsg: string;
    monitorResumedMsg: string;
    operationFailed: string;
    executionStartedMsg: string;
    executionFailed: string;
    monitorDeletedMsg: string;
    deleteFailed: string;
    everyHourAt: string;
    dailyAt: string;
    weeklyOn: string;
    dayNames: string;
    statusLabel: string;
    activeStatus: string;
    pausedStatus: string;
    nameLabel: string;
    executionsCount: string;
    anomaliesCount: string;
    noneLabel: string;
    lastRunLabel: string;
    neverLabel: string;
    actionsLabel: string;
    viewDetailsTooltip: string;
    runNowTooltip: string;
    pauseTooltip: string;
    resumeTooltip: string;
    deleteTooltip: string;
    deleteConfirm: string;
    aiMonitorsTitle: string;
    aiMonitorsSubtitle: string;
    refreshLabel: string;
    noMonitorsYet: string;
    noMonitorsHint: string;
    totalMonitors: string;
    // Detail page
    timeWindowUpdated: string;
    updateFailed: string;
    loadMonitorFailed: string;
    monitorNotFound: string;
    backToMonitors: string;
    configurationTitle: string;
    scheduleLabel: string;
    workflowLabel: string;
    databaseLabel: string;
    llmLabel: string;
    systemDefault: string;
    createdLabel: string;
    timeWindowLabel: string;
    autoDetect: string;
    today: string;
    yesterday: string;
    last3Days: string;
    last7Days: string;
    lastWeek: string;
    thisWeek: string;
    last30Days: string;
    last90Days: string;
    allTime: string;
    lastMonth: string;
    totalLabel: string;
    allStatus: string;
    allSeverity: string;
    successLabel: string;
    noAnomaliesYet: string;
    currentMonth: string;
    editLabel: string;
    aiFeaturesTitle: string;
    notificationsTitle: string;
    noNotificationsConfigured: string;
    editNotificationsTitle: string;
    notificationChannelsLabel: string;
    emailRecipientsLabel: string;
    emailRecipientsHint: string;
    slackChannelsLabel: string;
    slackChannelsHint: string;
    notificationUpdated: string;
    editAiFeaturesTitle: string;
    aiFeatureUpdated: string;
    cancelLabel: string;
    noExecutionsYet: string;
    anomaliesDetectedLabel: string;
    normalLabel: string;
    failedLabel: string;
    runningLabel: string;
    rowsLabel: string;
    viewAnalysis: string;
    executedSqlLabel: string;
    queryDataLabel: string;
    showingRowsRange: string;
    recentAnomaliesTitle: string;
    currentLabel: string;
    expectedLabel: string;
    sqlQueryTitle: string;
    storedSqlTemplate: string;
    timeWindowInfoMessage: string;
    aiAnalysisReportTitle: string;
    noAnomaliesLabel: string;
    anomalyDetectionTitle: string;
    trendPredictionTitle: string;
    directionLabel: string;
    forecast7DaysLabel: string;
    risksLabel: string;
    rootCauseAnalysisTitle: string;
    recommendedActionsTitle: string;
    expectedImpactLabel: string;
    runMonitorNowTitle: string;
    executeNowDescription: string;
    emailNotificationLabel: string;
    alwaysSendNotification: string;
    onlyWhenAnomaliesDetected: string;
    doNotSendNotification: string;
    alwaysSendNotificationHint: string;
    notificationWillBeSent: string;
    noNotificationSent: string;
    notifyOnAnomaly: string;
    editTimeWindowTitle: string;
    timeWindowSelectHint: string;
    timeWindowDynamicHint: string;
    executeLabel: string;
    updateLabel: string;
    recommendedFor: string;
    severityCriticalLabel: string;
    severityHighLabel: string;
    severityMediumLabel: string;
    severityLowLabel: string;
    // Schedule
    schedule: string;
    scheduleType: string;
    scheduleDaily: string;
    scheduleHourly: string;
    scheduleWeekly: string;
    scheduleTime: string;
    scheduleDayOfWeek: string;
    // Time Range
    timeRange: string;
    timeRangeType: string;
    timeRangeRelative: string;
    timeRangeAbsolute: string;
    timeRangeMixed: string;
    timeRangeUnknown: string;
    timeRangeAnalyzing: string;
    timeRangeWarning: string;
    timeRangeAbsoluteWarning: string;
    timeRangeMixedWarning: string;
    // AI Features
    aiFeatures: string;
    anomalyDetection: string;
    anomalyDetectionDesc: string;
    trendPrediction: string;
    trendPredictionDesc: string;
    rootCauseAnalysis: string;
    rootCauseAnalysisDesc: string;
    actionRecommendation: string;
    actionRecommendationDesc: string;
    // LLM Config
    llmConfig: string;
    useDefaultLlm: string;
    selectLlm: string;
    // Notifications
    notificationSettings: string;
    notificationChannels: string;
    emailNotification: string;
    slackNotification: string;
    emailRecipients: string;
    emailRecipientsPlaceholder: string;
    slackChannel: string;
    slackChannelPlaceholder: string;
    alertThreshold: string;
    // Severity
    severityLow: string;
    severityMedium: string;
    severityHigh: string;
    severityCritical: string;
    // Actions
    startMonitoring: string;
    runNow: string;
    pause: string;
    resume: string;
    viewDetails: string;
    // Status
    statusActive: string;
    statusPaused: string;
    statusDisabled: string;
    // Execution History
    executionHistory: string;
    lastExecution: string;
    nextExecution: string;
    executionTime: string;
    rowCount: string;
    // Anomalies
    recentAnomalies: string;
    anomaliesDetected: string;
    noAnomalies: string;
    currentValue: string;
    expectedRange: string;
    // Analysis Report
    analysisReport: string;
    viewFullAnalysis: string;
    trendDirection: string;
    trendUp: string;
    trendDown: string;
    trendStable: string;
    forecast7Days: string;
    identifiedRisks: string;
    probableCauses: string;
    probability: string;
    evidence: string;
    recommendedActions: string;
    expectedImpact: string;
    priority: string;
    // Messages
    monitorCreated: string;
    monitorUpdated: string;
    monitorDeleted: string;
    monitorPaused: string;
    monitorResumed: string;
    executionStarted: string;
    noMonitors: string;
    // CreateMonitorModal additional keys
    setAsAiMonitor: string;
    createMonitorButton: string;
    monitorNameRequired: string;
    sqlQueryAutoDetected: string;
    timeRangeTypeLabel: string;
    detectedPatternsLabel: string;
    timeWindowSelectionTitle: string;
    timeWindowSelectionDesc: string;
    generatingPreviewMsg: string;
    previewTransformedSqlLabel: string;
    dynamicTag: string;
    sqlDynamicUpdateInfo: string;
    executionScheduleTitle: string;
    dayPlaceholder: string;
    sundayFull: string;
    mondayFull: string;
    tuesdayFull: string;
    wednesdayFull: string;
    thursdayFull: string;
    fridayFull: string;
    saturdayFull: string;
    aiFeaturesLabel: string;
    emailRecipientsCommaSeparated: string;
    slackChannelsCommaSeparated: string;
    alertThresholdDesc: string;
    lowSeverityLabel: string;
    mediumSeverityLabel: string;
    highSeverityLabel: string;
    criticalOnlyLabel: string;
    useSystemDefaultLlm: string;
    monitorInfoAlert: string;
    failedToCreateMonitor: string;
    // CreateMonitorModal group labels
    standardRegexLabel: string;
    aiAssistedLabel: string;
    aiTransformDescription: string;
    aiTransformNote: string;
    emailChannelLabel: string;
    slackChannelLabel: string;
    absoluteDateWarningZh: string;
    mixedDateWarningZh: string;
    suggestRelativeDatesZh: string;
    fixedDatesNoteZh: string;
    // Create monitor from UI
    monitorCreatedMsg: string;
    createFailed: string;
    descriptionPlaceholder: string;
    databaseConnection: string;
    databaseConnectionRequired: string;
    selectDatabase: string;
    sqlQueryRequired: string;
    hourly: string;
    daily: string;
    weekly: string;
    runTime: string;
    dayOfWeek: string;
    sunday: string;
    monday: string;
    tuesday: string;
    wednesday: string;
    thursday: string;
    friday: string;
    saturday: string;
    // AI Analysis display
    sourceDocuments: string;
    dataSummary: string;
    noAnalysisAvailable: string;
    // Create mode (question vs manual SQL)
    createMode: string;
    questionMode: string;
    manualSqlMode: string;
    questionModeHint: string;
    workflow: string;
    selectWorkflow: string;
    workflowRequired: string;
    questionLabel: string;
    questionPlaceholder: string;
    questionRequired: string;
    generateSql: string;
    sqlGenerated: string;
    noSqlExtracted: string;
    generateSqlFailed: string;
    sqlGeneratedSuccess: string;
    generatedSqlEditable: string;
    sqlEditableHint: string;
    sqlWillAppearHere: string;
    selectWorkflowFirst: string;
    enterQuestionFirst: string;
    // Template Selection
    templates: string;
    selectTemplate: string;
    selectTemplateFirst: string;
    templateCategory: {
      custom: string;
      channelvex: string;
    };
    templateParameters: string;
    dataSource: string;
    dataSourceRequired: string;
    selectDataSource: string;
    selectLlmConfig: string;
    sentimentThreshold: string;
    targetMonth: string;
    minNegativeCount: string;
    vipLevels: string;
    spikeMultiplier: string;
    comparisonPeriod: string;
    requiresGoogleSheets: string;
    requiresSentimentAnalysis: string;
    previousMonth: string;
    configurableParameters: string;
    // Webhooks section on detail page
    webhooksSection: string;
    webhooksLinked: string;
    addWebhook: string;
    noWebhooksLinked: string;
    deliveries: string;
    neverTriggered: string;
    // InvestigationProgress step titles/descriptions
    investigationPreparing: string;
    investigationPreparingDesc: string;
    investigationGenerateQuery: string;
    investigationGenerateQueryDesc: string;
    investigationFetchData: string;
    investigationFetchDataDesc: string;
    investigationAiAnalysis: string;
    investigationAiAnalysisDesc: string;
    investigationComplete: string;
    investigationRedirecting: string;
    investigationFailed: string;
    investigating: string;
    investigationInProgress: string;
  };

  // Knowledge Base
  knowledge: {
    title: string;
    subtitle: string;
    uploadDocument: string;
    documentList: string;
    noDocuments: string;
    // Document fields
    docTitle: string;
    docType: string;
    departments: string;
    regions: string;
    productLines: string;
    relatedMetrics: string;
    author: string;
    approver: string;
    authorityLevel: string;
    effectiveDate: string;
    expiryDate: string;
    summary: string;
    chunks: string;
    // Doc types
    docTypePolicy: string;
    docTypeSOP: string;
    docTypeIncidentReport: string;
    docTypeManual: string;
    docTypeFAQ: string;
    // Status
    statusPending: string;
    statusProcessing: string;
    statusCompleted: string;
    statusFailed: string;
    // Actions
    viewChunks: string;
    reprocess: string;
    testSearch: string;
    editMetadata: string;
    // Upload
    uploadTitle: string;
    uploadHint: string;
    uploadDragText: string;
    uploadSizeLimit: string;
    selectFile: string;
    // Search
    searchPlaceholder: string;
    searchResults: string;
    relevanceScore: string;
    noResults: string;
    // Stats
    totalDocuments: string;
    totalChunks: string;
    documentsByType: string;
    serviceHealth: string;
    healthy: string;
    unhealthy: string;
    // Messages
    uploadSuccess: string;
    uploadFailed: string;
    deleteConfirm: string;
    deleteSuccess: string;
    reprocessSuccess: string;
    updateSuccess: string;
    loadFailed: string;
    deleteFailed: string;
    reprocessFailed: string;
    // Replace document
    replace: string;
    replaceTitle: string;
    replaceTooltip: string;
    replaceDescription: string;
    replaceConfirm: string;
    replaceSuccess: string;
    replaceFailed: string;
    // Filter labels
    statistics: string;
    allStatus: string;
    allTypes: string;
    // Pagination
    showingRange: string;
    // Detail page
    documentNotFound: string;
    backToList: string;
    createdBy: string;
    overviewTab: string;
    levelLabel: string;
    chunkLabel: string;
    noChunks: string;
    // Upload modal additional keys
    fileTypeNotAllowed: string;
    fileSizeTooLarge: string;
    pleaseSelectFile: string;
    pleaseEnterTitle: string;
    documentTitlePlaceholder: string;
    selectDocTypePlaceholder: string;
    enterDepartments: string;
    enterRegions: string;
    enterProductLines: string;
    enterRelatedMetrics: string;
    authorNamePlaceholder: string;
    approverNamePlaceholder: string;
    authorityLevelHint: string;
    documentProcessingInfo: string;
    updateFailed: string;
    documentSummaryPlaceholder: string;
    // KnowledgeStats component keys
    knowledgeBaseStatistics: string;
    qdrantNotConnected: string;
    vectorsInDatabase: string;
    noDocumentsYet: string;
    breakdown: string;
    // KnowledgeSearchTest component keys
    foundResults: string;
    enterQueryToSearch: string;
    searchTestSubtitle: string;
    searchQueryLabel: string;
    // Google Docs/Sheets import
    uploadFile: string;
    importFromUrl: string;
    googleDocsImport: string;
    googleImport: string;
    pleaseEnterUrl: string;
    invalidGoogleDocsUrl: string;
    invalidGoogleUrl: string;
    googleDocsShareHint: string;
    googleShareHint: string;
    titleOptional: string;
    importDocument: string;
    importSuccess: string;
    importFailed: string;
    accessDeniedDesc: string;
  };

  // Authentication
  auth: {
    login: string;
    logout: string;
    signup: string;
    signIn: string;
    signUp: string;
    email: string;
    password: string;
    confirmPassword: string;
    rememberMe: string;
    forgotPassword: string;
    noAccount: string;
    haveAccount: string;
    createAccount: string;
    welcomeBack: string;
    loginTitle: string;
    loginSubtitle: string;
    signupTitle: string;
    signupSubtitle: string;
    invalidCredentials: string;
    accountDisabled: string;
    emailRequired: string;
    passwordRequired: string;
    passwordMismatch: string;
    emailInvalid: string;
    passwordTooShort: string;
    signupSuccess: string;
    loginFailed: string;
    signupFailed: string;
    // Multi-tenant additions (PR8). All optional — pages use
    // `t.auth.findWorkspace?.title || 'Find Your Workspace'` fallback pattern,
    // so only zh-TW + en need real translations and the other 11 locales
    // gracefully fall through to the literal default.
    findWorkspace?: {
      title: string;
      subtitle: string;
      emailLabel: string;
      emailPlaceholder: string;
      submit: string;
      successMessage: string;
      backToLogin: string;
    };
    invite?: {
      accept?: {
        title: string;
        welcome: string;          // "歡迎加入 {tenantName}"
        passwordLabel: string;
        passwordPlaceholder: string;
        passwordConfirmLabel: string;
        passwordHint: string;
        nameLabel: string;
        nameOptional: string;
        submit: string;
        invalidToken: string;
        expiredToken: string;
        weakPassword: string;
        passwordMismatch: string;
      };
    };
    // The original `auth.login` key is already a string label, so the new
    // multi-tenant login extras live at this level with a `login` prefix
    // instead of nested under `auth.login.*`.
    loginForgotWorkspace?: string;     // "忘記 workspace？"
    loginFindWorkspaceLink?: string;
    loginRedirectingDashboard?: string; // shown during already-authed redirect
    // PR10 — cross-subdomain handoff landing page. Optional with literal en
    // fallback in the component, so only en + zh-TW need real translations.
    handoff?: {
      loading: string;
      errorExpired: string;
      errorGeneric: string;
      retry: string;
    };
  };

  // Multi-tenant workspace selector (PR8). Optional — falls back to literals.
  workspace?: {
    noWorkspaces: string;
    apexDescription: string;        // describes the platform admin card
    tenantOpenLink: string;         // "進入 workspace"
    inactiveBadge: string;
  };

  // LLM Configuration
  llmConfigs: {
    title: string;
    subtitle: string;
    /** Optional capability-aware subtitles. Falls back to English in the page when absent. */
    subtitleStt?: string;
    subtitleTts?: string;
    createConfig: string;
    editConfig: string;
    configName: string;
    provider: string;
    model: string;
    apiKey: string;
    baseUrl: string;
    temperature: string;
    maxTokens: string;
    systemPrompt: string;
    isGlobal: string;
    isDefault: string;
    isActive: string;
    testConnection: string;
    testSuccess: string;
    testFailed: string;
    noConfigs: string;
    deleteConfirm: string;
    // Providers
    providerOllama: string;
    providerOpenAI: string;
    providerAnthropic: string;
    providerGemini: string;
    providerXAI: string;
    // Additional fields
    name: string;
    namePlaceholder: string;
    nameRequired: string;
    requiresApiKey: string;
    apiKeyRequired: string;
    apiKeyPlaceholder: string;
    apiKeyEditHint: string;
    baseUrlRequired: string;
    modelRequired: string;
    modelPlaceholder: string;
    temperatureHint: string;
    systemPromptOptional: string;
    systemPromptHint: string;
    systemPromptPlaceholder: string;
    globalLabel: string;
    setAsDefault: string;
    active: string;
    inactive: string;
    default: string;
    global: string;
    responseTime: string;
    connectionSuccess: string;
    connectionFailed: string;
    // Messages
    createSuccess: string;
    updateSuccess: string;
    deleteSuccess: string;
    testingConnection: string;
    fetchFailed: string;
    loadFailed: string;
    configSaved: string;
    saveFailed: string;
    // Permission
    noPermission: string;
    noPermissionDesc: string;
    // Vertex AI
    vertexaiToggle: string;
    vertexaiEnabled: string;
    vertexaiDisabled: string;
    vertexaiProject: string;
    vertexaiProjectRequired: string;
    vertexaiProjectPlaceholder: string;
    vertexaiLocation: string;
    vertexaiLocationRequired: string;
    vertexaiLocationPlaceholder: string;
    vertexaiCredentials: string;
    vertexaiCredentialsRequired: string;
    vertexaiCredentialsPlaceholder: string;
    vertexaiCredentialsEditHint: string;
    // Embedding
    embeddingModel: string;
    embeddingModelPlaceholder: string;
    embeddingDimensions: string;
    embeddingDimensionsPlaceholder: string;
    // Memory Management
    memorySection: string;
    microCompactThreshold: string;
    microCompactThresholdHint: string;
    sessionCompactRatio: string;
    sessionCompactRatioHint: string;
    sessionL2CycleTrigger: string;
    sessionL2CycleTriggerHint: string;
    // Sigtron sidecar integration §2.8 — extra body pass-through
    extraBody: string;
    extraBodyHint: string;
    extraBodyPlaceholder: string;
    extraBodyInvalidJson: string;
    extraBodyMustBeObject: string;
  };

  // Embedding Configuration
  embeddingConfigs: {
    title: string;
    subtitle: string;
    createConfig: string;
    editConfig: string;
    configName: string;
    nameRequired: string;
    namePlaceholder: string;
    provider: string;
    model: string;
    modelPlaceholder: string;
    dimensions: string;
    dimensionsPlaceholder: string;
    apiKey: string;
    apiKeyRequired: string;
    apiKeyPlaceholder: string;
    apiKeyEditHint: string;
    baseUrl: string;
    baseUrlRequired: string;
    baseUrlPlaceholder: string;
    isDefault: string;
    active: string;
    inactive: string;
    default: string;
    testConnection: string;
    testSuccess: string;
    testFailed: string;
    testingConnection: string;
    connectionSuccess: string;
    connectionFailed: string;
    responseTime: string;
    noConfigs: string;
    noConfigsDesc: string;
    deleteConfirm: string;
    createSuccess: string;
    updateSuccess: string;
    deleteSuccess: string;
    configSaved: string;
    saveFailed: string;
    fetchFailed: string;
    loadFailed: string;
    noPermission: string;
    noPermissionDesc: string;
    providerGemini: string;
    providerOpenAI: string;
    providerOllama: string;
    providerCustom: string;
    vertexaiToggle: string;
    vertexaiEnabled: string;
    vertexaiDisabled: string;
    vertexaiProject: string;
    vertexaiProjectRequired: string;
    vertexaiProjectPlaceholder: string;
    vertexaiLocation: string;
    vertexaiLocationRequired: string;
    vertexaiLocationPlaceholder: string;
    vertexaiCredentials: string;
    vertexaiCredentialsRequired: string;
    vertexaiCredentialsPlaceholder: string;
    vertexaiCredentialsEditHint: string;
  };

  // Chat Logs
  chatLogs: {
    title: string;
    subtitle: string;
    messageList: string;
    noLogs: string;
    role: string;
    content: string;
    provider: string;
    model: string;
    latency: string;
    execution: string;
    workflow: string;
    filterByRole: string;
    filterByWorkflow: string;
    roleUser: string;
    roleAssistant: string;
    roleSystem: string;
    roleLlmPreprocess: string;
    statistics: string;
    totalMessages: string;
    totalTokens: string;
    avgLatency: string;
    messagesByRole: string;
    messagesByProvider: string;
    // Additional keys
    time: string;
    providerModel: string;
    // P1 Lane D (2026-05-19): legacy `tokens` (single combined column) split
    // into two columns. `totalTokens` (stats panel) is still defined above.
    promptTokens: string;
    completionTokens: string;
    actions: string;
    view: string;
    loadFailed: string;
    filters: string;
    startDate: string;
    endDate: string;
    clearFilters: string;
    fullContent: string;
    showingRange: string;
  };

  // Query Cache
  queryCache: {
    title: string;
    subtitle: string;
    createCache: string;
    editCache: string;
    cacheList: string;
    noCache: string;
    question: string;
    sqlQuery: string;
    workflow: string;
    isActive: string;
    hitCount: string;
    lastUsed: string;
    deleteConfirm: string;
    searchPlaceholder: string;
    // Additional fields
    taskQuery: string;
    sqlPreview: string;
    created: string;
    totalCachedQueries: string;
    totalCacheHits: string;
    hitRate: string;
    hitsPerQuery: string;
    activeCaches: string;
    topCachedQueries: string;
    hits: string;
    noCachedQueries: string;
    totalItems: string;
    cacheEntryDetails: string;
    cachedSql: string;
    lastHit: string;
    never: string;
    workflowId: string;
    sourceExecution: string;
    loadFailed: string;
    noPermission: string;
    noPermissionDesc: string;
    deleteFailed: string;
    // Messages
    createSuccess: string;
    updateSuccess: string;
    deleteSuccess: string;
    clearAll: string;
    clearAllConfirm: string;
    clearAllDescription: string;
    clearAllSuccess: string;
    clearAllFailed: string;
    entries: string;
    cacheHit: string;
    cacheMiss: string;
  };

  // Scheduled Tasks
  scheduledTasks: {
    title: string;
    subtitle: string;
    createTask: string;
    editTask: string;
    taskList: string;
    noTasks: string;
    taskName: string;
    workflow: string;
    schedule: string;
    scheduleType: string;
    cronExpression: string;
    nextRun: string;
    lastRun: string;
    isActive: string;
    // Schedule types
    daily: string;
    hourly: string;
    weekly: string;
    monthly: string;
    custom: string;
    once: string;
    // Days of week
    monday: string;
    tuesday: string;
    wednesday: string;
    thursday: string;
    friday: string;
    saturday: string;
    sunday: string;
    // Actions
    runNow: string;
    pause: string;
    resume: string;
    viewHistory: string;
    // Status
    statusActive: string;
    statusPaused: string;
    statusRunning: string;
    statusCompleted: string;
    statusFailed: string;
    // Messages
    createSuccess: string;
    updateSuccess: string;
    deleteSuccess: string;
    taskStarted: string;
    taskPaused: string;
    taskResumed: string;
    deleteConfirm: string;
    // Additional page strings
    loadFailed: string;
    toggleFailed: string;
    deleteFailed: string;
    taskExecutedSuccess: string;
    taskFailedMsg: string;
    runFailed: string;
    operationFailed: string;
    statusLabel: string;
    nameLabel: string;
    queryLabel: string;
    workflowLabel: string;
    scheduleLabel: string;
    nextRunLabel: string;
    lastRunLabel: string;
    runsLabel: string;
    emailLabel: string;
    actionsLabel: string;
    runNowTooltip: string;
    historyTooltip: string;
    editTooltip: string;
    deleteTooltip: string;
    successLabel: string;
    failedLabel: string;
    neverLabel: string;
    emailOnLabel: string;
    emailOffLabel: string;
    emailEnabledHint: string;
    timeLabel: string;
    statusColumnLabel: string;
    rowsLabel: string;
    durationLabel: string;
    errorLabel: string;
    noDataLabel: string;
    queryResultData: string;
    rowsCount: string;
    showingFirstRows: string;
    parseResultFailed: string;
    scheduledTasksTitle: string;
    scheduledTasksSubtitle: string;
    refreshLabel: string;
    createTaskButton: string;
    errorTitle: string;
    activeTasksLabel: string;
    totalExecutionsLabel: string;
    lastSuccessLabel: string;
    loadingLabel: string;
    noScheduledTasks: string;
    createFirstTask: string;
    taskNameLabel: string;
    taskNameRequired: string;
    taskNamePlaceholder: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    selectWorkflow: string;
    workflowRequired: string;
    queryRequired: string;
    queryPlaceholder: string;
    sqlLabel: string;
    sqlRequired: string;
    repeatLabel: string;
    executionTimeLabel: string;
    dayOfWeekLabel: string;
    selectDayLabel: string;
    dayOfMonthLabel: string;
    activeLabel: string;
    emailNotificationTitle: string;
    enableEmailNotification: string;
    recipientsLabel: string;
    recipientsRequired: string;
    recipientsHint: string;
    recipientsPlaceholder: string;
    sendOnSuccess: string;
    sendOnFailure: string;
    cancelButton: string;
    updateButton: string;
    createButton: string;
    executionHistoryTitle: string;
    noExecutionHistory: string;
    expandRowHint: string;
    yesLabel: string;
    noLabel: string;
    // Stats and footer
    totalTasks: string;
    showingTasks: string;
  };

  // Profile
  profile: {
    title: string;
    subtitle: string;
    personalInfo: string;
    accountSettings: string;
    securitySettings: string;
    displayName: string;
    email: string;
    currentPassword: string;
    newPassword: string;
    confirmNewPassword: string;
    changePassword: string;
    updateProfile: string;
    // Additional profile fields
    manageAccountSettings: string;
    basicInformation: string;
    name: string;
    nameRequired: string;
    emailCannotChange: string;
    emailVerification: string;
    verified: string;
    notVerified: string;
    changePasswordButton: string;
    currentPasswordRequired: string;
    newPasswordRequired: string;
    passwordMinLength: string;
    confirmPasswordRequired: string;
    passwordsDoNotMatch: string;
    changePasswordHint: string;
    accountInformation: string;
    userId: string;
    roles: string;
    noRoles: string;
    createdAt: string;
    updatedAt: string;
    lastLogin: string;
    never: string;
    workflowPermissions: string;
    permView: string;
    permExecute: string;
    permEdit: string;
    // Messages
    updateSuccess: string;
    updateFailed: string;
    passwordChanged: string;
    passwordChangeFailed: string;
    passwordMismatch: string;
    currentPasswordWrong: string;
    loadFailed: string;
    fetchFailed: string;
  };

  // ChannelVex × Google Calendar (profile page)
  calendar: {
    title: string;
    helpText: string;
    statusLabel: string;
    statusConnected: string;
    statusNotConnected: string;
    accountLabel: string;
    connectButton: string;
    disconnectButton: string;
    connectedToast: string;
    disconnectedToast: string;
    connectError: string;
    initError: string;
    disconnectError: string;
  };

  // Form Validation
  validation: {
    required: string;
    invalidEmail: string;
    invalidUrl: string;
    invalidNumber: string;
    minLength: string;
    maxLength: string;
    minValue: string;
    maxValue: string;
    passwordTooShort: string;
    passwordMismatch: string;
    invalidFormat: string;
    alreadyExists: string;
    notFound: string;
  };

  // Customer 360 View
  customer360: {
    title: string;
    subtitle: string;
    // Configuration
    configs: string;
    createConfig: string;
    editConfig: string;
    configName: string;
    configNamePlaceholder: string;
    configDescription: string;
    configDescriptionPlaceholder: string;
    noConfigs: string;
    deleteConfirmConfig: string;
    setAsDefault: string;
    isDefault: string;
    // Data Sources
    dataSources: string;
    chatSource: string;
    chatSourceRequired: string;
    customerIdField: string;
    customerIdFieldPlaceholder: string;
    customerInfoSource: string;
    customerInfoEnabled: string;
    customerInfoTable: string;
    customerInfoIdColumn: string;
    ordersSource: string;
    ordersEnabled: string;
    ordersTable: string;
    ordersIdColumn: string;
    fieldMappings: string;
    addField: string;
    columnName: string;
    displayLabel: string;
    fieldType: string;
    removeField: string;
    // AI Settings
    aiSettings: string;
    useDefaultLlm: string;
    selectLlm: string;
    useKnowledgeRca: string;
    useKnowledgeRcaHint: string;
    // View Page
    searchCustomer: string;
    enterCustomerId: string;
    generateView: string;
    generating: string;
    customerNotFound: string;
    noDataAvailable: string;
    // Tabs
    overviewTab: string;
    chatHistoryTab: string;
    ordersTab: string;
    analysisTab: string;
    // Overview
    customerId: string;
    dataSourcesTooltip: string;
    generatedAt: string;
    generationTime: string;
    // Chat History
    noChatHistory: string;
    platform: string;
    sender: string;
    message: string;
    sentiment: string;
    positive: string;
    negative: string;
    neutral: string;
    // Analysis
    summary: string;
    sentimentOverview: string;
    averageScore: string;
    trend: string;
    improving: string;
    stable: string;
    declining: string;
    riskAssessment: string;
    churnRisk: string;
    low: string;
    medium: string;
    high: string;
    riskFactors: string;
    rootCauses: string;
    issue: string;
    probability: string;
    evidence: string;
    recommendedActions: string;
    priority: string;
    action: string;
    rationale: string;
    relatedDocuments: string;
    relevance: string;
    // Messages
    configCreated: string;
    configUpdated: string;
    configDeleted: string;
    loadFailed: string;
    createFailed: string;
    updateFailed: string;
    deleteFailed: string;
    generateFailed: string;
    // No Orders
    noOrders: string;
    ordersNotEnabled: string;
    // Browse Customers
    browseCustomers: string;
    browseCustomersTitle: string;
    searchCustomerPlaceholder: string;
    selectCustomer: string;
    messageCount: string;
    firstSeen: string;
    lastSeen: string;
    platforms: string;
    customersFound: string;
    worksheetsQueried: string;
    queryTime: string;
    loadingCustomers: string;
    noCustomersFound: string;
    loadCustomersFailed: string;
    browseCustomersHelp: string;
    accessDeniedDesc: string;
  };

  // Privacy Audit
  privacy: {
    // Page
    title: string;
    subtitle: string;
    adminRequired: string;
    accessDenied: string;
    accessDeniedDesc: string;
    dataRefreshed: string;
    refresh: string;
    // Tabs
    overview: string;
    auditLogs: string;
    // Stats
    totalAiAccesses: string;
    successfulAccesses: string;
    deniedAccesses: string;
    modeDistribution: string;
    modeDetails: string;
    workflows: string;
    // Privacy Modes
    zeroData: string;
    summaryOnly: string;
    fullAi: string;
    // Filters
    user: string;
    selectUser: string;
    workflow: string;
    selectWorkflow: string;
    privacyMode: string;
    selectMode: string;
    actionType: string;
    selectType: string;
    result: string;
    all: string;
    allowed: string;
    denied: string;
    dateRange: string;
    filter: string;
    reset: string;
    // Table
    timestamp: string;
    reason: string;
    actions: string;
    totalRecords: string;
    exportCsv: string;
    status: string;
    latency: string;
    dataAccessed: string;
    errorMessage: string;
    // Detail Modal
    auditLogDetails: string;
    timestampLabel: string;
    userId: string;
    workflowId: string;
    sessionId: string;
    metadata: string;
    // Access control
    accessRequired: string;
  };

  // Webhooks
  webhooks: {
    title: string;
    subtitle: string;
    createWebhook: string;
    editWebhook: string;
    name: string;
    description: string;
    url: string;
    method: string;
    headers: string;
    payloadTemplate: string;
    retryCount: string;
    retryDelay: string;
    timeout: string;
    triggerOnSeverity: string;
    allSeverities: string;
    linkedMonitor: string;
    noMonitor: string;
    enabled: string;
    disabled: string;
    testWebhook: string;
    viewLogs: string;
    deliveryLogs: string;
    testSuccess: string;
    testFailed: string;
    created: string;
    updated: string;
    deleted: string;
    deleteConfirm: string;
    noWebhooks: string;
    availableVariables: string;
    variableHelp: string;
    total: string;
    failed24h: string;
    successRate: string;
    activeToggle: string;
    clickToEnable: string;
    clickToDisable: string;
    loadFailed: string;
    noPermission: string;
    noPermissionDesc: string;
    // Delivery log table columns
    colTime: string;
    colStatus: string;
    colAttempt: string;
    colDuration: string;
    colError: string;
    // Incoming Webhooks
    incoming: {
      title: string;
      subtitle: string;
      create: string;
      edit: string;
      name: string;
      namePlaceholder: string;
      description: string;
      descriptionPlaceholder: string;
      incomingPath: string;
      incomingPathPlaceholder: string;
      incomingPathRule: string;
      databaseSuffix: string;
      databaseSuffixPlaceholder: string;
      databaseSuffixHelp: string;
      tenantId: string;
      tenantIdPlaceholder: string;
      authType: string;
      isEnabled: string;
      apiKey: string;
      hmacSecret: string;
      hmacHeaderName: string;
      hmacTimestampHeader: string;
      hmacToleranceSec: string;
      ipAllowlist: string;
      ipAllowlistPlaceholder: string;
      rateLimit: string;
      queueDepth: string;
      maxBody: string;
      eventSchema: string;
      eventSchemaPlaceholder: string;
      defaultEventsLabel: string;
      schemaExampleLabel: string;
      eventPayloadExamples: string;
      eventPayloadExampleHelp: string;
      copyPayloadExample: string;
      payloadCopied: string;
      noPayloadExamples: string;
      copyUrl: string;
      dryTest: string;
      logs: string;
      urlCopied: string;
      created: string;
      updated: string;
      disabled: string;
      enabled: string;
      noWebhooks: string;
      statusReady: string;
      statusFailed: string;
      statusPending: string;
      statusUnknown: string;
      acceptedEventTypes: string;
      schemaJsonError: string;
      loadFailed: string;
      saveFailed: string;
      testFailed: string;
      logReceived: string;
      logStatus: string;
      logEventType: string;
      logHttp: string;
      logError: string;
      logEmpty: string;
      colTenant: string;
      colDatabase: string;
      colGrantedTenants: string;
      colAuth: string;
      colOrdering: string;
      colTables: string;
      authApiKey: string;
      authHmac: string;
      authIpAllowlist: string;
      authApiKeyHmac: string;
      authNoneDev: string;
      secretsModalTitle: string;
      secretsModalDesc: string;
      apiKeyLabel: string;
      hmacSecretLabel: string;
      orderingMode: string;
      orderingNone: string;
      orderingWebhook: string;
      orderingEntity: string;
      orderingKey: string;
      orderingKeyPlaceholder: string;
      orderingKeyRequired: string;
      orderingNoKeys: string;
      orderingShardCount: string;
      syncIntervalMinutes: string;
      syncBatchSize: string;
      orderingWebhookWarning: string;
      engineerModeGuideTitle: string;
      engineerModeGuideIntro: string;
      engineerModeGuideSchemaLabel: string;
      engineerModeGuideConnectionLabel: string;
      engineerModeGuideGrantedTenants: string;
      engineerModeGuideStep1: string;
      engineerModeGuideStep2: string;
      engineerModeGuideStep3: string;
      manageGrants: string;
      grantsTitle: string;
      grantsLoadFailed: string;
      grantsAdd: string;
      grantsAddSuccess: string;
      grantsAddFailed: string;
      grantsRemove: string;
      grantsRemoveSuccess: string;
      grantsRemoveFailed: string;
      grantsSelectTenant: string;
      grantsNoTenants: string;
      grantsTenantColumn: string;
      grantsTenantIdColumn: string;
      grantsImpactTitle: string;
      grantsImpactTitleDanger: string;
      grantsImpactInspectFailed: string;
      grantsImpactRevokeForTenant: string;
      grantsImpactAffectedSummary: string;
      grantsImpactNoWorkflows: string;
      grantsImpactActive: string;
      grantsImpactInactive: string;
    };
    // Delivery log detail
    statusCode: string;
    responseLabelLog: string;
    // Testing and empty state
    testingWebhook: string;
    noDeliveryLogs: string;
    // Severity select options
    severityLow: string;
    severityMedium: string;
    severityHigh: string;
    severityCritical: string;
    // Footer and placeholders
    webhooksCount: string;
    namePlaceholder: string;
    descriptionPlaceholder: string;
    urlPlaceholder: string;
    variableSyntaxHelp: string;
  };

  // Memory Management
  memory: {
    title: string;
    subtitle: string;
    myMemories: string;
    workflowMemories: string;
    totalMemories: string;
    yourMemories: string;
    pendingJobs: string;
    content: string;
    type: string;
    accessCount: string;
    sourceSession: string;
    created: string;
    actions: string;
    delete: string;
    exclude: string;
    include: string;
    refresh: string;
    selectWorkflow: string;
    deleteConfirm: string;
    saveToMemory: string;
    loadError: string;
    deleteSuccess: string;
    deleteError: string;
    updateSuccess: string;
    updateError: string;
    factTypes: {
      user: string;
      feedback: string;
      project: string;
      reference: string;
      unclassified: string;
    };
    settings: {
      title: string;
      llmConfig: string;
      llmConfigRequired: string;
      selectLlmConfig: string;
      embeddingModel: string;
      embeddingModelTooltip: string;
      maxPerUser: string;
      maxPerWorkflow: string;
      pruneThreshold: string;
      pruneThresholdTooltip: string;
      minAccessCount: string;
      minAccessCountTooltip: string;
      enabled: string;
      days: string;
      save: string;
      saveSuccess: string;
      saveError: string;
      prune: string;
      pruneConfirm: string;
      pruneSuccess: string;
      pruneError: string;
      notConfigured: string;
      notConfiguredDesc: string;
    };
    staleDated: {
      title: string;
      subtitle: string;
      empty: string;
      archive: string;
      archiveConfirm: string;
      archiveSuccess: string;
      deleteConfirm: string;
      bulkArchive: string;
      selected: string;
    };
    // T1.1 — memory/unclassified/page.tsx — admin reclassifier UI
    unclassified: {
      title: string;
      subtitle: string;
      refresh: string;
      saveAll: string;
      save: string;
      selectType: string;
      emptyText: string;
      columns: {
        content: string;
        proposedType: string;
        created: string;
        action: string;
      };
      toasts: {
        loadFailed: string;
        reclassified: string;
        saveFailed: string;
      };
    };
  };

  // Actionable AI
  actionable: {
    // Page
    auditTrail: string;
    auditDescription: string;
    // Table columns
    actionTitle: string;
    severity: string;
    targetTable: string;
    affectedRows: string;
    // Type labels
    typeSqlWrite: string;
    typeKnowledge: string;
    // Filters
    filterByStatus: string;
    // Pagination
    totalActions: string;
    // Audit modal
    audit: string;
    auditTrailFor: string;
    noAuditLogs: string;
    // Action card (chat)
    actionProposed: string;
    aiReasoning: string;
    sqlPreview: string;
    targetDatabase: string;
    estimatedRows: string;
    dryRun: string;
    execute: string;
    cancelAction: string;
    // Confirmation modal
    actionDetails: string;
    sqlStatement: string;
    sqlModifiedWarning: string;
    sqlModifiedRerunDryRun: string;
    dryRunResults: string;
    rowsAffected: string;
    expiresIn: string;
    expired: string;
    beforeState: string;
    afterState: string;
    rerunDryRun: string;
    confirmExecute: string;
    // Statuses
    proposed: string;
    dryRunPending: string;
    dryRunComplete: string;
    approved: string;
    executing: string;
    executed: string;
    failed: string;
    cancelled: string;
    expiredStatus: string;
    // Severity levels
    severityLow: string;
    severityMedium: string;
    severityHigh: string;
    severityCritical: string;
    // Messages
    dryRunSuccess: string;
    dryRunFailed: string;
    executeSuccess: string;
    executeFailed: string;
    actionCancelled: string;
    cancelFailed: string;
    checksumMismatch: string;
    dryRunExpired: string;
    // Database settings
    writePermissions: string;
    allowWrite: string;
    allowWriteHint: string;
    writeWhitelist: string;
    writeWhitelistHint: string;
    maxAffectedRows: string;
    maxAffectedRowsHint: string;
    // Permissions
    canAction: string;
    canActionLabel: string;
    actionsFromHistory: string;
  };

  // Document Intelligence
  documentIntelligence: {
    // Page
    title: string;
    subtitle: string;
    // Status labels
    statusProcessing: string;
    statusCompleted: string;
    statusFailed: string;
    // Doc type labels
    docTypeContract: string;
    docTypePolicy: string;
    docTypeManual: string;
    docTypeReport: string;
    docTypeKyc: string;
    // Messages
    loadFailed: string;
    deleteSuccess: string;
    deleteFailed: string;
    copiedToClipboard: string;
    // Table columns
    colStatus: string;
    colTitle: string;
    colType: string;
    colPages: string;
    colChunks: string;
    colDepartments: string;
    colCreated: string;
    colActions: string;
    // Action tooltips
    tooltipSearchDoc: string;
    tooltipAskQuestion: string;
    deleteConfirmTitle: string;
    deleteConfirmDesc: string;
    // Stats
    statTotalDocs: string;
    statCompleted: string;
    statProcessing: string;
    statFailed: string;
    statTotalChunks: string;
    // Toolbar
    searchPlaceholder: string;
    allTypes: string;
    searchAll: string;
    uploadDocument: string;
    // Empty / pagination
    emptyNoDocuments: string;
    showingInfo: string;
    // Search panel
    searchDrawerTitle: string;
    searchPrefix: string;
    hybridQA: string;
    vectorSearch: string;
    singleDocument: string;
    queryPlaceholder: string;
    searchQueryPlaceholder: string;
    usePageIndexTooltip: string;
    usePageIndexLabel: string;
    topNLabel: string;
    nResults: string;
    askBtn: string;
    searchBtn: string;
    analyzingDocs: string;
    searchingVectors: string;
    enterQuestion: string;
    hybridModeDesc: string;
    vectorModeDesc: string;
    aiAnswer: string;
    copyAnswer: string;
    citationsLabel: string;
    foundChunks: string;
    noChunksFound: string;
    enterQuestionWarning: string;
    // Upload modal
    uploadTitle: string;
    doneBtn: string;
    uploadingBtn: string;
    uploadAndProcessBtn: string;
    processingDoc: string;
    processedSuccess: string;
    processingFailedMsg: string;
    processingTimeout: string;
    processInBackground: string;
    dragText: string;
    dragHint: string;
    fileLabel: string;
    docTitleLabel: string;
    docTitleRequired: string;
    docTitlePlaceholder: string;
    docTypeLabel: string;
    docTypeRequired: string;
    docTypePlaceholder: string;
    departmentsLabel: string;
    departmentsPlaceholder: string;
    regionsLabel: string;
    regionsPlaceholder: string;
    selectFileWarning: string;
    uploadSuccess: string;
  };

  // Documents & Knowledge
  documentsKnowledge: {
    pageTitle: string;
    pageSubtitle: string;
    tabKnowledge: string;
    tabIntelligence: string;
  };

  // Knowledge Base Settings
  knowledgeSettings: {
    title: string;
    subtitle: string;
    autoSummaryEnabled: string;
    autoSummaryEnabledDesc: string;
    autoSummaryBatchSize: string;
    autoSummaryInterval: string;
    summaryLlm: string;
    summaryLlmDesc: string;
    synthesizerLlm: string;
    synthesizerLlmDesc: string;
    selectLlm: string;
    noLlmConfigured: string;
    articleFilingMode: string;
    filingAuto: string;
    filingManual: string;
    filingDisabled: string;
    confidenceThreshold: string;
    summaryStatus: string;
    summaryPending: string;
    summaryGenerating: string;
    summaryCompleted: string;
    summaryFailed: string;
    generateSummary: string;
    generatingSummary?: string;
    generateSummarySuccess: string;
    noSummaryLlm: string;
    keyConcepts: string;
    keyFindings: string;
    savedSuccess: string;
    // Synthesis (Phase 2)
    synthesize: string;
    synthesizeDesc: string;
    synthesizing: string;
    synthesisResult: string;
    synthesisConfidence: string;
    synthesisConfidenceHigh: string;
    synthesisConfidenceMedium: string;
    synthesisConfidenceLow: string;
    synthesisSources: string;
    noSynthesizerLlm: string;
  };

  // KYC Case Management
  kyc: {
    // Page
    title: string;
    subtitle: string;
    // Status labels
    statusPending: string;
    statusInProgress: string;
    statusCompleted: string;
    statusFlagged: string;
    // Messages
    loadFailed: string;
    deleteSuccess: string;
    deleteFailed: string;
    // Table columns
    colCaseName: string;
    colEntityName: string;
    colEntityType: string;
    colStatus: string;
    colCompleteness: string;
    colRiskLevel: string;
    colDocs: string;
    colCreated: string;
    colActions: string;
    // Action tooltips
    tooltipViewDetails: string;
    deleteConfirmTitle: string;
    deleteConfirmDesc: string;
    // Stats
    statPending: string;
    statInProgress: string;
    statCompleted: string;
    statFlagged: string;
    // Toolbar
    searchPlaceholder: string;
    allStatuses: string;
    newKycCase: string;
    // Empty / pagination
    emptyNoCases: string;
    createKycCase: string;
    showingInfo: string;
    // Detail drawer
    drawerTitle: string;
    caseNotFound: string;
    tabOverview: string;
    tabCompleteness: string;
    tabUbo: string;
    tabSanctions: string;
    // Overview
    caseName: string;
    entityName: string;
    entityType: string;
    riskLevel: string;
    notAssessed: string;
    createdBy: string;
    assignedTo: string;
    unassigned: string;
    created: string;
    updated: string;
    documents: string;
    document: string;
    role: string;
    chunks: string;
    noDocumentsUploaded: string;
    // Completeness
    completenessTitle: string;
    rerunCheck: string;
    noCompletenessResults: string;
    mandatoryDocsFound: string;
    colDocumentType: string;
    colRequired: string;
    colCheckStatus: string;
    colConfidence: string;
    requiredTag: string;
    optionalTag: string;
    foundTag: string;
    missingTag: string;
    completenessCheckCompleted: string;
    completenessCheckFailed: string;
    // UBO
    uboTitle: string;
    reanalyze: string;
    runAnalysis: string;
    noUboResults: string;
    ultimateBeneficialOwners: string;
    ownershipChain: string;
    colName: string;
    colOwnershipPct: string;
    colUboType: string;
    colNationality: string;
    colParentEntity: string;
    colChildEntity: string;
    colSource: string;
    unknownType: string;
    maxDepthWarning: string;
    uboCached: string;
    uboCompleted: string;
    uboFailed: string;
    // Sanctions
    sanctionsTitle: string;
    recheck: string;
    noSanctionsResults: string;
    matchFound: string;
    noMatch: string;
    colListSource: string;
    colEntityNameCol: string;
    colScore: string;
    colPrograms: string;
    noSanctionsMatch: string;
    checkedAgainst: string;
    potentialMatchNoData: string;
    sanctionsCheckCompleted: string;
    sanctionsCheckFailed: string;
    // Create modal
    createTitle: string;
    createCaseBtn: string;
    caseNameLabel: string;
    caseNameRequired: string;
    caseNamePlaceholder: string;
    entityNameLabel: string;
    entityNameRequired: string;
    entityNamePlaceholder: string;
    entityTypeLabel: string;
    entityTypeRequired: string;
    entityTypePlaceholder: string;
    documentsOptional: string;
    dragFilesText: string;
    dragFilesHint: string;
    createSuccess: string;
    createFailed: string;
    loadDetailFailed: string;
  };

  // Vector Index Maintenance
  vectorMaintenance: {
    // Page
    title: string;
    subtitle: string;
    // Status labels
    statusIndexed: string;
    statusPending: string;
    statusProcessing: string;
    statusError: string;
    // Health labels
    healthHealthy: string;
    healthWarning: string;
    healthCritical: string;
    healthLoading: string;
    healthUnknown: string;
    // Messages
    loadFailed: string;
    rebuildFailed: string;
    rebuildAllFailed: string;
    reindexingStarted: string;
    rebuildTriggered: string;
    // Table columns
    colTitle: string;
    colStatus: string;
    colChunks: string;
    colVectors: string;
    colEmbeddingModel: string;
    colLastIndexed: string;
    colActions: string;
    // Rebuild
    rebuildConfirmTitle: string;
    rebuildConfirmDesc: string;
    rebuildBtn: string;
    rebuildVectorsTooltip: string;
    // Stats
    statTotalDocs: string;
    statTotalVectors: string;
    statPending: string;
    statErrors: string;
    statIndexSize: string;
    // Toolbar
    searchPlaceholder: string;
    allStatuses: string;
    rebuildAllConfirmTitle: string;
    rebuildAllConfirmDesc: string;
    rebuildAllBtn: string;
    // Empty / pagination
    emptyNoDocuments: string;
    showingInfo: string;
  };

  // InsightVex Query
  insightvex: {
    // Intent labels
    intentDocument: string;
    intentDatabase: string;
    intentHybrid: string;
    // Citations
    citationsCount: string;
    pageLabel: string;
    // Message
    you: string;
    insightvexName: string;
    queryTimeTooltip: string;
    // View mode
    chart: string;
    table: string;
    // Export
    exportChartPng: string;
    exportDataCsv: string;
    // SQL
    generatedSql: string;
    // Session sidebar
    newSession: string;
    noSessionsYet: string;
    untitledSession: string;
    messagesCount: string;
    deleteSessionTooltip: string;
    // Chat header
    headerTitle: string;
    untitled: string;
    intentLabel: string;
    autoDetect: string;
    // Welcome
    welcomeTitle: string;
    welcomeDesc: string;
    documentSearch: string;
    databaseQuery: string;
    hybridAnalysis: string;
    welcomeCapabilities: string;
    welcomeExDoc: string;
    welcomeExTrend: string;
    welcomeExDetail: string;
    welcomeTip: string;
    // Sending
    analyzingQuery: string;
    // Input
    inputPlaceholder: string;
    inputHint: string;
    // Errors / messages
    errorDefault: string;
    sessionDeleted: string;
    sessionDeleteFailed: string;
    loadSessionFailed: string;
    // Fallback text
    queryExecutedSuccessfully: string;
    reasoningChain: string;
    // Reasoning chain step translations (keyed by backend step.key)
    rc: {
      queryClassification: { label: string; detail: string };
      documentSearch: { label: string; detail: string };
      documentSearchNone: { label: string; detail: string };
      documentSearchFailed: { label: string; detail: string };
      treeNavigation: { label: string; detail: string };
      answerSynthesis: { label: string; detail: string };
      llmSynthesis: { label: string; detail: string };
      sqlGeneration: { label: string; detail: string };
      sqlGenerationNoLlm: { label: string; detail: string };
      queryExecution: { label: string; detail: string };
      queryExecutionNoRows: { label: string; detail: string };
      queryExecutionNoDb: { label: string; detail: string };
      databaseQueryFailed: { label: string; detail: string };
      resultMerge: { label: string; detail: string };
    };
  };
  license: {
    title: string;
    description: string;
    subtitle: string;
    status: string;
    activate: string;
    deactivate: string;
    refresh: string;
    licenseKey: string;
    enterLicenseKey: string;
    plan: string;
    features: string;
    expiresAt: string;
    lastValidated: string;
    active: string;
    inactive: string;
    expired: string;
    expiringSoon: string;
    activateSuccess: string;
    deactivateSuccess: string;
    refreshSuccess: string;
    noLicense: string;
    noLicenseDesc: string;
    confirmDeactivate: string;
    licensee: string;
    maxUsers: string;
    unlimited: string;
    changeLicense: string;
    activateLicense: string;
    enterKey: string;
    actions: string;
    deactivateConfirmTitle: string;
    deactivateConfirmDesc: string;
    activateError: string;
    refreshError: string;
    deactivateError: string;
    enterKeyWarning: string;
    featureListenme: string;
    featureChannelvex: string;
    featureDocreview: string;
    planEnterprise: string;
    planProfessional: string;
    planFree: string;
  };
  // T1b — Platform admin License 管理（cross-tenant）
  licenseAdmin: {
    title: string;
    subtitle: string;
    tenantsColumn: string;
    planColumn: string;
    featuresColumn: string;
    expiresColumn: string;
    lastValidatedColumn: string;
    editButton: string;
    saveButton: string;
    cancelButton: string;
    editorTitle: string;
    licenseKey: string;
    licenseKeyPlaceholder: string;
    licenseKeyRequired: string;
    featuresGrid: string;
    enabled: string;
    noneEnabled: string;
    notLicensed: string;
    noExpiry: string;
    noTenants: string;
    cascadeOffTitle: string;
    cascadeOffMessage: string;
    dependencyViolation: string;
    saveSuccess: string;
    saveError: string;
    noPermission: string;
    noPermissionDesc: string;
    planFree: string;
    planPro: string;
    planEnterprise: string;
  };
  usage: {
    title: string;
    subtitle: string;
    totalDocuments: string;
    queriesToday: string;
    activeUsers: string;
    indexHealth: string;
    totalVectors: string;
    queriesMonth: string;
    period7d: string;
    period30d: string;
    period90d: string;
    docUploadTrend: string;
    queryVolume: string;
    moduleUsage: string;
    indexStatus: string;
    uploads: string;
    queries: string;
    module: string;
    status: string;
    indexed: string;
    pending: string;
    processing: string;
    error: string;
    healthy: string;
    warning: string;
    critical: string;
    loading: string;
    loadError: string;
    noData: string;
    noModuleData: string;
    noVectorData: string;
    vectorIndexDetails: string;
    indexSize: string;
    failedDocuments: string;
    recentErrors: string;
  };
  listenme: {
    title: string;
    tasks: string;
    feedback: string;
    settings: string;
    insights: string;
    // Tasks
    taskName: string;
    taskType: string;
    taskStatus: string;
    createTask: string;
    editTask: string;
    deleteTask: string;
    responses: string;
    // Task statuses
    statusUpcoming: string;
    statusActive: string;
    statusEnded: string;
    statusCancelled: string;
    statusVerifying: string;
    statusPendingDistribution: string;
    statusDistributed: string;
    statusVerificationFailed: string;
    // Feedback
    feedbackContent: string;
    sentiment: string;
    sentimentPositive: string;
    sentimentNeutral: string;
    sentimentNegative: string;
    topics: string;
    feedbackDate: string;
    // Sync
    syncNow: string;
    syncing: string;
    syncSuccess: string;
    lastSync: string;
    // Settings
    apiKey: string;
    apiSecret: string;
    walletBaseUrl: string;
    aiBaseUrl: string;
    testConnection: string;
    connectionSuccess: string;
    connectionFailed: string;
    connected: string;
    connectionConfig: string;
    syncEnabled: string;
    syncInterval: string;
    syncSettings: string;
    settingsDescription: string;
    configSaved: string;
    neverSynced: string;
    saveSyncSettings: string;
    apiKeyRequired: string;
    apiSecretRequired: string;
    apiKeyPlaceholder: string;
    apiSecretPlaceholder: string;
    hours: string;
    hour: string;
    // Not configured
    notConfigured: string;
    notConfiguredDesc: string;
    goToSettings: string;
    // Per-tenant settings
    tenantBadge: string;
    setupNow: string;
    // Insights
    showInsights: string;
    hideInsights: string;
    generateInsights: string;
    noInsights: string;
    typeSurvey: string;
    typePoll: string;
    typeFeedback: string;
    feedbackSubtitle: string;
    insightNumber: string;
    mentions: string;
    sentimentScore: string;
    respondentId: string;
    aiAnalysis: string;
    unknownSentiment: string;
    taskLog: string;
    // Feedback dashboard additions
    selectTaskFirst: string;
    selectTaskForInsights: string;
    insightsStarted: string;
    taskIdLabel: string;
    summaryLabel: string;
    durationLabel: string;
    referenceSource: string;
    refreshBtn: string;
    scoreSummary: string;
    contactInfo: string;
    feedbackScore: string;
    referenceFeedbackCount: string;
  };

  analyticsUsage: {
    title: string;
    subtitle: string;
    tabUsage: string;
    tabAnalytics: string;
  };

  // Page onboarding tips (shown as tooltip next to page title)
  pageTips: {
    dashboard: string;
    workflows: string;
    executions: string;
    analyticsUsage: string;
    knowledge: string;
    memory: string;
    documents: string;
    kyc: string;
    insightvex: string;
    customer360: string;
    listenmeTasks: string;
    listenmeFeedback: string;
    listenmeSettings: string;
    users: string;
    actionAudit: string;
    llmConfigs: string;
    embeddingConfigs: string;
    scheduledTasks: string;
    vectorMaintenance: string;
    license: string;
  };

  channelVex: {
    title: string;
    subtitle: string;
    settings: string;
    createTenant: string;
    tenantName: string;
    tenantNamePlaceholder: string;
    descriptionPlaceholder: string;
    totalTenants: string;
    withChannels: string;
    channels: string;
    addChannel: string;
    noChannels: string;
    templates: string;
    handoffRules: string;
    conversations: string;
    analytics: string;
    general: string;
    llmConfig: string;
    selectLlmConfig: string;
    databaseConnection: string;
    selectDatabase: string;
    defaultLocale: string;
    webhookUrl: string;
    saveAll: string;
    templatePlaceholder: string;
    template_welcome: string;
    template_menu: string;
    template_searching: string;
    template_post_query: string;
    template_transfer: string;
    template_end: string;
    template_error: string;
    template_idle_close: string;
    handoffKeywords: string;
    handoffKeywordsPlaceholder: string;
    profanityWords: string;
    profanityWordsPlaceholder: string;
    confidenceThreshold: string;
    slackBotToken: string;
    slackChannelId: string;
    filterMode: string;
    filterChannel: string;
    externalUser: string;
    channelType: string;
    mode: string;
    messageCount: string;
    lastMessage: string;
    conversationDetail: string;
    chatTimeline: string;
    noMessages: string;
    roleUser: string;
    roleAi: string;
    roleAgent: string;
    roleSystem: string;
    loadFailed: string;
    tenantNotFound: string;
    conversationNotFound: string;
    // Channel config labels
    lineAccessToken: string;
    lineAccessTokenPlaceholder: string;
    lineChannelSecret: string;
    lineChannelSecretPlaceholder: string;
    whatsappPhoneNumberId: string;
    whatsappPhoneNumberIdPlaceholder: string;
    whatsappAccessToken: string;
    whatsappAccessTokenPlaceholder: string;
    whatsappVerifyToken: string;
    whatsappVerifyTokenPlaceholder: string;
    // Locale names
    localeEn: string;
    localeZhTW: string;
    localeJa: string;
    localeKo: string;
    localeTh: string;
    // AI Settings tab
    aiSettings: string;
    systemPrompt: string;
    systemPromptPlaceholder: string;
    memoryWindowSize: string;
    memoryWindowSizeHelp: string;
    noLlmConfigured: string;
    // G9: preload skills on the tenant
    preloadSkills: string;
    preloadSkillsHelp: string;
    preloadSkillsPlaceholder: string;
    previewSkill: string;
    // Identity collection
    identityCollection: string;
    identityCollectionEnabled: string;
    identityCollectionTrigger: string;
    triggerBeforeChat: string;
    triggerAfter3Messages: string;
    triggerNatural: string;
    identityFields: string;
    addField: string;
    fieldKey: string;
    fieldLabel: string;
    fieldRequired: string;
    // Handoff tab
    handoffSettings: string;
    handoffCommunication: string;
    handoffTriggerRules: string;
    teamsWebhookUrl: string;
    teamsWebhookUrlPlaceholder: string;
    handoffMessageLabel: string;
    handoffMessagePlaceholder: string;
    // Knowledge Base tab
    knowledgeBase: string;
    knowledgeBaseSharedNote: string;
    uploadDocument: string;
    noDocuments: string;
    documentName: string;
    documentType: string;
    documentStatusLabel: string;
    embeddingProgress: string;
    deleteDocument: string;
    deleteDocumentConfirm: string;
    noTextExtracted: string;
    // Telegram
    telegramBotToken: string;
    telegramBotTokenPlaceholder: string;
    telegramWebhookUrl: string;
    // Conversation detail enhancements
    sentimentScore: string;
    sentimentPositive: string;
    sentimentNeutral: string;
    sentimentNegative: string;
    deliveryStatusLabel: string;
    statusSent: string;
    statusDelivered: string;
    statusRead: string;
    statusFailed: string;
    identityInfo: string;
    userEmail: string;
    userPhone: string;
    userCustomerId: string;
    // Presets & defaults
    loadPreset: string;
    presetCustomerService: string;
    presetSales: string;
    presetTechSupport: string;
    presetFaqBot: string;
    presetAppointment: string;
    loadDefaults: string;
    defaultsLoaded: string;
    showInactive: string;
    enableTenant: string;
    confirmEnable: string;
    tenantEnabled: string;
    enableFailed: string;
    disableDescription: string;
    // WebChat channel
    webchatBotName: string;
    webchatBotNamePlaceholder: string;
    webchatThemeColor: string;
    webchatAllowedOrigins: string;
    webchatAllowedOriginsPlaceholder: string;
    webchatInitialMessages: string;
    webchatInitialMessagesPlaceholder: string;
    // Storage Sources (admin info tab)
    storageSources: string;
    storageSourcesManagedByTenant: string;
    storageSourcesCount: string;
    // Channel CRUD
    editChannel: string;
    whatsappAppSecret: string;
    // HR Recruitment
    hr: {
      tab: string;
      config: string;
      hrUsers: string;
      addHrUser: string;
      pipelineSummary: string;
      candidates: string;
      allStates: string;
      allRoles: string;
      searchName: string;
      noData: string;
      contact: string;
      resumeSummary: string;
      interviewSummary: string;
      noInterview: string;
      sendInterview: string;
      nextRound: string;
      talentPool: string;
      reject: string;
      hire: string;
      decisionNote: string;
      useCase: string;
      customerService: string;
      hrRecruitment: string;
      stateNew: string;
      stateResumeSubmitted: string;
      stateResumeAnalyzed: string;
      stateInterviewSent: string;
      stateInterviewDone: string;
      stateHrDecided: string;
      stateTalentPool: string;
      stateClosed: string;
      total: string;
      new: string;
      analyzed: string;
      interviewing: string;
      decided: string;
      botAction: string;
      role: string;
      score: string;
      skills: string;
      decision: string;
      email: string;
      phone: string;
      experience: string;
      company: string;
      jobTitle: string;
      education: string;
      noResumeSummary: string;
      candidateDetail: string;
      noRole: string;
      unknown: string;
      switchUseCase: string;
      confirmSwitch: string;
    };
    voice?: {
      section?: { title: string; empty: { title: string; body: string; cta: string } };
      enabled?: { label: string };
      stt?: {
        provider: { label: string; empty: string; add: string };
        // Sigtron Option A2 (2026-05-23): per-tenant STT language + prompt hints
        language?: { label: string; tooltip: string; useDefault: string; autoDetect: string };
        prompt?: { label: string; tooltip: string; placeholder: string };
        // P2 (2026-06-05): Sigtron-only per-tenant OpenCC mode dropdown
        opencc?: {
          label: string; tooltip: string;
          useDefault: string; s2twp: string; s2tw: string; off: string;
        };
      };
      tts?: { provider: { label: string; empty: string }; voice: { label: string; unknownWarn: string } };
      policy?: {
        table: { title: string };
        stt: string;
        tts: { off: string; textOnly: string; voiceOnly: string; both: string };
        realtime: string;
        realtimePlatformRequired: string;
      };
      cost?: { capLabel: string; warn: string; exceededUserMsg: string; inboundCapLabel?: string };
      error?: { sttFailedUserMsg: string; unsupportedFormat: string; tooLong: string };
      transcript?: { echoPrefix: string };
      admin?: {
        pageTitle: string;
        tabs: { config: string; usage: string; transcripts: string };
        headerEditNotice: string;
        saveButton: string;
        cancelButton: string;
        unsavedWarning: string;
        providerNotConfigured: string;
        addProvider: string;
        voiceIdLabel: string;
        voiceIdCustomWarn: string;
        voiceIdPresets: { provider: string; voices: { value: string; label: string }[] }[];
        cardTitle?: string;
        providerSelectPlaceholder?: string;
      };
      // R9-1 (Sigtron sidecar integration plan §5.3): voicePolicy / tenant LlmConfig
      // 變更僅影響後續通話，in-flight 通話維持原設定直到結束。
      // 用於 channelvex/voice/components/VoiceConfigSection.tsx 與 channelvex/detail (AI Settings tab) submit 按鈕旁的靜態 banner。
      changeAffectsNextCallBanner?: { title: string; description: string };
      usage?: {
        monthCost: string;
        projectedCost: string;
        callsByChannel: string;
        callsByProvider: string;
        errorRate24h: string;
        sttRate: string;
        ttsRate: string;
        realtimeRate: string;
        sessionsTable: { time: string; channel: string; endUser: string; mode: string; duration: string; cost: string; status: string };
      };
      transcripts?: {
        searchPlaceholder: string;
        empty: string;
        drawer: { title: string; transcript: string; toolCalls: string; latencyBreakdown: string; audioPlayback: string };
      };
      widget: {
        states: {
          idle: string;
          requestingPermission: string;
          permissionDenied: string;
          connecting: string;
          listening: string;
          botSpeaking: string;
          thinking: string;
          interrupted: string;
          muted: string;
          poorNetwork: string;
          reconnecting: string;
          ended: string;
          error: string;
        };
        idleWarning: {
          title: string;
          descriptionTemplate: string;
        };
        endedReason: {
          userEnded: string;
          idleTimeout: string;
          maxDuration: string;
          abandoned: string;
          error: string;
        };
        actions: {
          startCall: string;
          endCall: string;
          mute: string;
          unmute: string;
          retry: string;
          permissionPrompt: string;
        };
        summary: { duration: string };
        /** WebChat v2 voice surface — Figma "voice mode ui" (node 29:581)
         *  + muted state (node 52:367). */
        v2: {
          title: string;
          listening: string;
          analyzing: string;
          responding: string;
          muted: string;
          userTyping: string;
        };
        heroAria: {
          listening: string;
          botSpeaking: string;
          thinking: string;
          muted: string;
        };
      };
    };

    // Education Industry Pack — Tutor (Lane G)
    tutor?: {
      title: string;
      description: string;
      sidebar: {
        label: string;
        industryControlled: string;
      };
      settingsPage: {
        title: string;
        subtitle: string;
        loadError: string;
        saveSuccess: string;
        saveError: string;
        saveButton: string;
        cancelButton: string;
        industryGate: {
          title: string;
          description: string;
          docsLink: string;
        };
        readOnlyNotice: string;
        postclassPushSection: {
          title: string;
          description: string;
        };
        postclassPushEnabled: {
          label: string;
          help: string;
        };
        intervals: {
          label: string;
          help: string;
          placeholder: string;
        };
        timeWindow: {
          label: string;
          help: string;
          startLabel: string;
          endLabel: string;
          invalidRange: string;
        };
        maxPerDay: {
          label: string;
          help: string;
        };
        crossClassSection: {
          title: string;
          description: string;
        };
        crossClassVisible: {
          label: string;
          help: string;
        };
        studentUrl: {
          title: string;
          description: string;
          copy: string;
          copied: string;
          unavailable: string;
        };
      };
      studentPrefs: {
        pageTitle: string;
        subtitle: string;
        empty: string;
        loadError: string;
        columns: {
          endUserId: string;
          selfPracticeOptIn: string;
          postClassPushOptOut: string;
          quietHours: string;
          lastUpdated: string;
        };
        valueOn: string;
        valueOff: string;
        quietHoursNone: string;
        editButton: string;
        editTitle: string;
        saveButton: string;
        cancelButton: string;
        saveSuccess: string;
        saveError: string;
        fields: {
          selfPracticeOptIn: string;
          selfPracticeOptInHelp: string;
          postClassPushOptOut: string;
          postClassPushOptOutHelp: string;
          quietHoursStart: string;
          quietHoursEnd: string;
          quietHoursHelp: string;
          notificationChannels: string;
          notificationChannelsHelp: string;
        };
      };
      voiceUnsupportedNotice: string;
      lectureIngest?: {
        tabLabel: string;
        pageTitle: string;
        subtitle: string;
        uploadSection: {
          title: string;
          description: string;
        };
        fields: {
          classId: string;
          classIdHelp: string;
          className: string;
          classNameHelp: string;
          teacherName: string;
          teacherNameHelp: string;
          language: string;
          languageHelp: string;
        };
        media: {
          label: string;
          help: string;
          dragHint: string;
        };
        slide: {
          label: string;
          help: string;
          dragHint: string;
        };
        submitButton: string;
        submitSuccess: string;
        submitError: string;
        atLeastOneFile: string;
        recentJobsSection: {
          title: string;
          empty: string;
          refresh: string;
        };
        columns: {
          createdAt: string;
          classId: string;
          className: string;
          teacherName: string;
          status: string;
          stages: string;
        };
        statusLabels: {
          pending: string;
          running: string;
          succeeded: string;
          failed: string;
          cancelled: string;
        };
      };
      // Phase 1 image-gen — visual-aid UI strings (alt fallback + errors)
      image?: {
        defaultAlt: string;
        unavailable: string;
        generating: string;
        rateLimitTenant: string;
        rateLimitUser: string;
        // Phase 2 A3 — placeholders for the cleanup cron lifecycle. The
        // history endpoint returns attachments[].deletedAt = ISO string
        // (soft-deleted, within grace window) or `null` (live). Hard-
        // deleted images already disappear from the DB so the client
        // shows hardDeleted when the URL load fails (onError fallback).
        softDeleted?: string;
        hardDeleted?: string;
        // Phase 2 C2 — student-triggered 🎨 button UI strings. Surfaced
        // only when tutorImageOnDemandEnabled=true on the config endpoint.
        askForVisualButton?: string;   // button label + tooltip
        askForVisualLoading?: string;  // pending-state tooltip
        quotaExhausted?: string;       // deniedReason: rate_user / rate_tenant
        derivationFailed?: string;     // deniedReason: no_context / derive_failed
      };
      // Phase 2 E6 — flipbook UI strings (pageIndicator uses {current}/{total} placeholders).
      flipbook?: {
        pageIndicator?: string;          // "Page {current} / {total}"
        failedPagePlaceholder?: string;  // shown on failed page slot
        loadingHotspots?: string;        // overlay while vision call is in flight
        swipeHint?: string;              // bottom-right hint on first paint
      };
    };

    // WebChat persistent identity — email verification
    identity?: {
      verifyEmail: {
        subject: string;
        greeting: string;
        body: string;
        otpLabel: string;
        ttlNotice: string;
        signature: string;
      };
      // Task 34: OTP input card (webchat UI)
      otp?: {
        title: string;            // "Enter your verification code"
        placeholder: string;      // "6-digit code"
        submitButton: string;
        resendButton: string;
        countdownLabel: string;   // "Expires in {minutes}:{seconds}"
        resendAvailableIn: string; // "Resend available in {seconds}s"
        successMessage: string;
        errorExpired: string;     // "Code expired — please resend"
        errorWrong: string;       // "Wrong code — {attempts}/5"
        errorLocked: string;      // "Too many failed attempts. Please request a new code."
        errorNotFound: string;    // "No pending verification — please request a code first"
      };
      // Task 35: Pairing code card (webchat UI — cross-channel binding)
      pairing?: {
        triggerButton: string;        // "📱 Also receive on another channel"
        modalTitle: string;           // "Pair with another channel"
        selectChannelLabel: string;   // "Select channel"
        channelLine: string;          // "LINE"
        channelTelegram: string;      // "Telegram"
        channelWhatsapp: string;      // "WhatsApp"
        codeLabel: string;            // "Your pairing code:"
        copyButton: string;           // "Copy"
        copiedMessage: string;        // "Copied!"
        instructions: string;         // "Send 'bind <code>' to our bot within 5 minutes"
        expiresIn: string;            // "Expires in {minutes}:{seconds}"
        expired: string;              // "Code expired — generate a new one"
        errorQuota: string;           // "Too many codes generated. Wait 30 min."
        errorGeneric: string;         // "Failed to generate pairing code. Please try again."
      };
    };
  };

  tenantPortal?: {
    // Navigation & Layout
    title: string;
    dashboard: string;
    conversations: string;
    endUsers: string;
    knowledgeBase: string;
    storageSources: string;
    templates: string;
    settings: string;
    changeWorkspace: string;

    // Workspace Selector
    selectWorkspace: string;
    welcomeBack: string;
    insightvexAdmin: string;
    chooseWorkspace: string;
    noWorkspaces: string;

    // Dashboard
    tenantOverview: string;
    conversationsToday: string;
    activeConversations: string;
    totalEndUsers: string;
    activeChannels: string;

    // Conversations
    totalConversations: string;
    filterByStatus: string;
    filterByChannel: string;
    searchConversations: string;
    noConversations: string;
    conversationDetail: string;
    chatTimeline: string;
    backToConversations: string;

    // End Users
    endUserList: string;
    totalUsers: string;
    activeUsers: string;
    blockedUsers: string;
    searchUsers: string;
    mergeUsers: string;
    primaryUser: string;
    mergeInto: string;
    blockUser: string;
    unblockUser: string;
    userProfile: string;
    personalInfo: string;
    channelIdentities: string;
    accessRules: string;
    allowedFolders: string;
    noFoldersAssigned: string;
    addFolderAccess: string;
    removeAccess: string;
    linkedIdentities: string;
    updateProfile: string;
    backToEndUsers: string;

    // Knowledge Base
    uploadDocument: string;
    documentName: string;
    documentType: string;
    documentSize: string;
    documentStatus: string;
    noDocuments: string;
    deleteDocument: string;
    deleteDocumentConfirm: string;

    // Storage Sources
    connectGoogleDrive: string;
    connectOneDrive: string;
    addStorageSource: string;
    storageProvider: string;
    displayLabel: string;
    rootFolder: string;
    enableAutoSync: string;
    syncInterval: string;
    testConnection: string;
    connectionSuccess: string;
    connectionFailed: string;
    syncNow: string;
    syncing: string;
    lastSynced: string;
    folderBrowser: string;
    disconnected: string;
    noStorageSources: string;
    statusActive: string;
    statusError: string;
    statusDisconnected: string;

    // Templates
    templateEditor: string;
    selectLocale: string;
    saveTemplates: string;
    templatesSaved: string;

    // Settings tabs
    generalSettings: string;
    channelSettings: string;
    aiSettingsTab: string;
    handoffSettingsTab: string;

    // WebChat
    widgetSecret: string;
    allowedOrigins: string;
    themeColor: string;
    botName: string;
    botAvatarUrl: string;
    initialMessages: string;
    copyWidgetCode: string;

    // Chat page (public)
    typeMessage: string;
    send: string;
    connecting: string;
    connectionLost: string;

    // Members
    members: string;
    membersHint: string;
    addMember: string;
    memberEmail: string;
    memberRole: string;
    memberAdded: string;
    memberRemoved: string;
    roleUpdated: string;
    cannotRemoveSelf: string;
    userNotFound: string;
    alreadyMember: string;
    tenantAdmin: string;
    tenantViewer: string;

    // Storage OAuth settings
    storageSettings: string;
    storageOAuthCredentials?: string;
    googleDrive: string;
    oneDrive: string;
    oauthClientId: string;
    oauthClientSecret: string;
    googleOAuthClientIdPlaceholder: string;
    googleOAuthClientSecretPlaceholder: string;
    azureOAuthClientIdPlaceholder: string;
    azureOAuthClientSecretPlaceholder: string;

    // WebChat integration
    webchatIntegration: string;
    webchatStandaloneUrl: string;
    webchatStandaloneDesc: string;
    webchatWidgetUrl: string;
    webchatWidgetDesc: string;
    webchatEmbedSnippet: string;
    webchatEmbedDesc: string;

    // Handoff extras
    profanityWordsLabel: string;
    keywordsExtra: string;
    profanityExtra: string;

    // Storage Source Detail
    storageSourceNotFound: string;
    rootFolderId: string;
    rootFolderIdExtra: string;
    rootFolderIdPlaceholder: string;
    syncConfiguration: string;
    autoSync: string;
    intervalMinutes: string;
    testConnectionBtn: string;
    testConnectionOk: string;
    testConnectionFailed: string;
    testConnectionError: string;
    deleteSourceConfirm: string;
    deleteSourceDescription: string;
    loadFolders: string;
    loadFoldersHint: string;
    labelRequired: string;

    // Conversation Detail - role labels
    roleUser: string;
    roleAi: string;
    roleAgent: string;
    roleSystem: string;

    // Members form
    enterValidEmail: string;
    displayNameOptional: string;
    password: string;
    passwordExtra: string;
    passwordPlaceholder: string;
    failedToAddMember: string;
    failedToUpdateRole: string;
    failedToRemoveMember: string;

    // Settings - channel config labels
    accessTokenLabel: string;
    channelSecretLabel: string;
    phoneNumberIdLabel: string;
    botTokenLabel: string;
    botNameLabel: string;
    themeColorLabel: string;
    enterAppSecret: string;

    // Storage Sources empty state
    configureStorageFirst: string;

    // Common
    noPermission: string;
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    actions: string;
    status: string;
    name: string;
    email: string;
    phone: string;
    channel: string;
    loading: string;
    selectFolderPrompt: string;
    configure: string;

    // Folder Access Mapping
    folderAccessMapping: string;
    addMapping: string;
    matchRule: string;
    matchValueLabel: string;
    publicFolder: string;
    companyNameMatch: string;
    emailDomainMatch: string;
    manualMatch: string;

    // Sync Status
    syncStatus: string;
    scanFiles: string;
    scanStarted: string;
    processEmbeddings: string;
    processingStarted: string;
    totalFiles: string;
    embeddedFiles: string;
    pendingFiles: string;
    processingFiles: string;
    failedFiles: string;
    noDocumentsScanned: string;
    documentRemoved: string;
    allDocumentsCleared: string;
    deleteDocConfirm: string;
    clearAllConfirm: string;
    clearAllDescription: string;

    // Conversation delete & channel binding
    deleteConversationConfirm: string;
    bindChannel: string;
    channelUserIdLabel: string;
    channelBound: string;

    // End User detail — new fields (Task 8)
    endUser?: {
      lastSeenAt: string;
      lastSeenNever: string;
      identityVerified: string;
      identityUnverified: string;
      identityBoundAt: string;
      identityLastSeen: string;
      identityChannelType: string;
      identityChannelUserId: string;
      // Phase 2: verified contacts (Task 33)
      verifiedContacts?: {
        title: string;
        empty: string;
        typeColumn: string;
        valueColumn: string;
        verifiedAtColumn: string;
        verifiedViaColumn: string;
        actionColumn: string;
        revokeButton: string;
        revokeConfirm: string;
        revokeSuccess: string;
        revokeFailed: string;
      };
      // Phase 2: merge history (Task 33)
      mergeHistory?: {
        title: string;
        empty: string;
        reasonVerifiedMerge: string;
        reasonBindingCode: string;
        reasonAdminRevoke: string;
        mergedFromTo: string;
      };
    };
  };

  messaging: {
    title: string;
    subtitle: string;
    connectionStatus: string;
    notLinked: string;
    notLinkedDesc: string;
    connecting: string;
    connected: string;
    disconnected: string;
    loggedOut: string;
    linkWhatsApp: string;
    disconnect: string;
    disconnectConfirm: string;
    reconnect: string;
    scanQrTitle: string;
    scanQrInstructions: string;
    scanQrStep1: string;
    scanQrStep2: string;
    scanQrStep3: string;
    qrExpired: string;
    qrRetry: string;
    linkSuccess: string;
    linkFailed: string;
    linkedAs: string;
    linkedAt: string;
    whatsappJid: string;
    displayName: string;
    linkedAccounts: string;
    noLinkedAccounts: string;
    unlinkConfirm: string;
    channelHealth: string;
    channelHealthDesc: string;
    healthy: string;
    unhealthy: string;
    connectedSessions: string;
    whatsapp: string;
    banWarning: string;
    banWarningDesc: string;
    chatHistory: string;
    chatHistoryTitle: string;
    noChatHistory: string;
    inbound: string;
    outbound: string;
    viewChat: string;
    latency: string;
    olderMessages: string;
    newerMessages: string;
    /** Section label shown in agent-config Channel Binding for the WhatsApp pairing block. */
    connectionTitle?: string;
    /** Hint copy explaining one QR pairing covers all baileys bindings under the user. */
    pairingScopeHint?: string;
    /** Primary button: start QR pairing when not yet linked. */
    pairWhatsapp?: string;
    /** Primary button: start QR pairing when already linked (replaces existing). */
    rePair?: string;
  };
  agentChat: {
    title: string;
    newChat: string;
    noConversations: string;
    emptyStateTitle: string;
    emptyStateDescription: string;
    inputPlaceholder: string;
    send: string;
    disclaimer: string;
    thinking: string;
    toolCall: string;
    toolResult: string;
    done: string;
    error: string;
    running: string;
    deleteConfirm: string;
    deleteSuccess: string;
    createError: string;
    sendError: string;
    suggestions: string;
    stop: string;
    toolInput: string;
    // Wave 3A Workstream D: background-task badge
    backgroundTask: string;
    viewResult: string;
    hideResult: string;
    cancel: string;
  };
  agentConfig: {
    title: string;
    createAgent: string;
    editAgent: string;
    name: string;
    description: string;
    type: string;
    master: string;
    child: string;
    parent: string;
    workflows: string;
    databases: string;
    documents: string;
    llmConfig: string;
    systemPrompt: string;
    active: string;
    inactive: string;
    selectAgent: string;
    noAgents: string;
    scheduled: string;
    deleteConfirm: string;
    nameRequired: string;
    selectParent: string;
    selectWorkflows: string;
    selectDatabases: string;
    selectLlmConfig: string;
    descriptionPlaceholder: string;
    systemPromptPlaceholder: string;
    loadError: string;
    total: string;
    subtitle: string;
    emptyHint: string;
    adminRequired: string;
    namePlaceholder: string;
    toolNotInPool: string;
    enabledToolsLabel: string;
    enabledToolsHelp: string;
    enabledToolsPlaceholder: string;
    refreshToolsTooltip: string;
  };
  agentHooks: {
    loadFailed: string;
    title: string;
    subtitle: string;
    newHook: string;
    editHook: string;
    deleteConfirm: string;
    columns: {
      event: string;
      scope: string;
      command: string;
      toolFilter: string;
      priority: string;
      enabled: string;
      actions: string;
    };
    fields: {
      event: string;
      command: string;
      args: string;
      env: string;
      scope: string;
      scopeRef: string;
      toolFilter: string;
      enabled: string;
      timeoutMs: string;
      priority: string;
      description: string;
    };
    placeholders: {
      command: string;
      args: string;
      env: string;
      scopeRef: string;
      toolFilter: string;
      description: string;
      selectEvent: string;
    };
    validation: {
      eventRequired: string;
      commandRequired: string;
      commandAbsolutePath: string;
      invalidJson: string;
    };
    toasts: {
      enabled: string;
      disabled: string;
      updateFailed: string;
      deleted: string;
      deleteFailed: string;
      createSuccess: string;
      updateSuccess: string;
      saveFailed: string;
    };
    actions: {
      refresh: string;
      cancel: string;
      save: string;
      create: string;
      delete: string;
      edit: string;
    };
  };
  agentSkills: {
    title: string;
    subtitle: string;
    createSkill: string;
    editSkill: string;
    name: string;
    displayName: string;
    description: string;
    content: string;
    category: string;
    active: string;
    inactive: string;
    assignedAgents: string;
    noSkills: string;
    deleteConfirm: string;
    adminRequired: string;
    nameRequired: string;
    nameFormat: string;
    displayNameRequired: string;
    finance: string;
    operations: string;
    coordination: string;
    general: string;
    namePlaceholder: string;
    displayNamePlaceholder: string;
    descriptionPlaceholder: string;
    contentPlaceholder: string;
    scope: string;
    scopeRef: string;
    scopeRefTenant: string;
    scopeRefWorkflow: string;
    scopeRefUser: string;
    scopeRefPlaceholder: string;
    // G9: assignment drawer
    manageAssignments: string;
    noAssignments: string;
    agent: string;
    preload: string;
    preloadInfo: string;
    preloadTooltip: string;
    assignmentsLoadFailed: string;
    assignmentPatchFailed: string;
    toggleFailed: string;
    // Tenant-admin read-only notice
    globalSkillReadOnly: string;
  };
  agentTasks: {
    planTitle: string;
    taskStarted: string;
    taskCompleted: string;
    taskFailed: string;
    planComplete: string;
    pending: string;
    approved: string;
    in_progress: string;
    completed: string;
    failed: string;
    noActivePlan: string;
    approve: string;
    autoExecute: string;
  };
  agentChannel: {
    title: string;
    createBinding: string;
    editBinding: string;
    channelType: string;
    whatsapp: string;
    telegram: string;
    phoneNumber: string;
    chatId: string;
    credentials: string;
    accessToken: string;
    phoneNumberId: string;
    appSecret: string;
    verifyToken: string;
    botToken: string;
    testMessage: string;
    testSuccess: string;
    testFailed: string;
    noBindings: string;
    deleteConfirm: string;
    webhookUrl: string;
    lastMessage: string;
    subtitle: string;
    agent: string;
    active: string;
    inactive: string;
    agentRequired: string;
    phoneRequired: string;
    chatIdRequired: string;
    botTokenRequired: string;
    loadError: string;
    deleteError: string;
    saveError: string;
    phonePlaceholder: string;
    selectAgent: string;
  };
  agentComm: {
    title: string;
    subtitle: string;
    allToAll: string;
    clearAll: string;
    clearConfirm: string;
    noAgents: string;
    from: string;
    to: string;
    authorized: string;
    blocked: string;
    ruleCreated: string;
    ruleDeleted: string;
    batchCreated: string;
    batchCleared: string;
  };
  // Wave 3A Workstream D: admin background-task monitor + chat badge strings.
  backgroundTasks: {
    title: string;
    subtitle: string;
    colId: string;
    colAgent: string;
    colSubject: string;
    colStatus: string;
    colCreated: string;
    colStarted: string;
    colCompleted: string;
    colActions: string;
    status_queued: string;
    status_running: string;
    status_completed: string;
    status_failed: string;
    status_cancelled: string;
    filterStatus: string;
    filterAll: string;
    cancelTask: string;
    cancelConfirmTitle: string;
    cancelConfirmBody: string;
    confirmCancel: string;
    cancelled: string;
    cancelFailed: string;
    onlyQueuedCancellable: string;
    loadFailed: string;
  };
  agentScheduledTasks: {
    title: string;
    subtitle: string;
    total: string;
    active: string;
    recurring: string;
    oneTime: string;
    description: string;
    question: string;
    agent: string;
    type: string;
    schedule: string;
    timezone: string;
    status: string;
    lastRun: string;
    nextRun: string;
    runCount: string;
    actions: string;
    edit: string;
    delete: string;
    deleteConfirm: string;
    runNow: string;
    runQueued: string;
    noTasks: string;
    createHint: string;
    everyMinutes: string;
    daily: string;
    weekly: string;
    success: string;
    failed: string;
    never: string;
    editTask: string;
    saveError: string;
    deleteError: string;
    cronExpression: string;
    cronHelp: string;
    lastResult: string;
    showInactive: string;
  };
  documentScope: {
    scopeTags: string;
    scopeAll: string;
    scopeHelp: string;
    scopePlaceholder: string;
    global: string;
    all: string;
    outOfScope: string;
  };
  skillImport: {
    importFromGithub: string;
    pasteUrl: string;
    browseRepo: string;
    urlPlaceholder: string;
    repoPlaceholder: string;
    importing: string;
    importSuccess: string;
    importError: string;
    noSkillsFound: string;
    source: string;
    manual: string;
    github: string;
    filesystem: string;
    scriptsStatus: string;
    noScripts: string;
    approved: string;
    pending: string;
    approveScripts: string;
    approveConfirm: string;
    update: string;
    updateSuccess: string;
    browseName: string;
    browseDescription: string;
    browseScripts: string;
    browseYes: string;
    browseNo: string;
    browseImported: string;
    browseImportBtn: string;
    importedMessage: string;
  };
  eval: {
    title: string;
    tabTestCases: string;
    tabEvalRuns: string;
    tabCompare: string;
    tabProductionHealth: string;
    createTestCase: string;
    importFromSession: string;
    newEvalRun: string;
    testCaseName: string;
    category: string;
    question: string;
    expectedToolCalls: string;
    expectedSqlPatterns: string;
    expectedAnswerCriteria: string;
    tags: string;
    passRate: string;
    passed: string;
    warned: string;
    failed: string;
    running: string;
    completed: string;
    cancelled: string;
    pending: string;
    viewTranscript: string;
    promoteToTestCase: string;
    viewSession: string;
    runModel: string;
    judgeModel: string;
    trialsPerCase: string;
    filterByTags: string;
    errorRate: string;
    sqlFailureRate: string;
    avgLatency: string;
    anomalies: string;
    noData: string;
    confirmDelete: string;
    evalRunning: string;
    selectLlmConfig: string;
    totalSessions: string;
    last30Days: string;
    todaySnapshot: string;
    compareRuns: string;
    differences: string;
    runAPassedBFailed: string;
    runBPassedAFailed: string;
    loadError: string;
    runStarted: string;
    cancelError: string;
    selectBothRuns: string;
    compareError: string;
    problemSet: {
      tabLabel: string;
      singleQuestion: string;
      create: string;
      edit: string;
      confirmDelete: string;
      name: string;
      description: string;
      agentConfig: string;
      tags: string;
      steps: string;
      stepName: string;
      question: string;
      addStep: string;
      removeStep: string;
      gradingCriteria: string;
      expectedToolCalls: string;
      expectedSqlPatterns: string;
      expectedAnswerCriteria: string;
      runTabLabel: string;
      singleRun: string;
      newRun: string;
      runName: string;
      trialsPerSet: string;
      filterByTags: string;
      matchingSets: string;
      judgeModel: string;
      trial: string;
      viewTranscript: string;
      transcript: string;
      stepResults: string;
      totalSets: string;
      loadError: string;
      runStarted: string;
      cancelError: string;
      saveSuccess: string;
      deleteSuccess: string;
      noSteps: string;
      stepCount: string;
      compareTabLabel: string;
      singleRunCompare: string;
      comparePSRunA: string;
      comparePSRunB: string;
      compareButton: string;
      showDiffOnly: string;
      noComparison: string;
      stepChanged: string;
    };
  };
  performanceMetrics: {
    title: string;
    teamOverview: string;
    moduleDetail: string;
    weeklyReports: string;
    quarterly: string;
    moduleManagement: string;
    alertHistory: string;
    accuracy: string;
    latency: string;
    cost: string;
    p95Latency: string;
    avgCost: string;
    target: string;
    current: string;
    previous: string;
    status: string;
    green: string;
    amber: string;
    red: string;
    period: string;
    week: string;
    month: string;
    quarter: string;
    owner: string;
    product: string;
    module: string;
    noData: string;
    noModules: string;
    noAlerts: string;
    noReports: string;
    viewDetail: string;
    acknowledge: string;
    exportCsv: string;
    createModule: string;
    editModule: string;
    deleteModule: string;
    targets: string;
    notifyConfig: string;
    ownerHistory: string;
    alertFrequency: string;
    summary: string;
    reportDetail: string;
    ruleBasedSummary: string;
    aiSummary: string;
    onlineMode: string;
    offlineMode: string;
    activeAlerts: string;
    resolvedAlerts: string;
    feedback: string;
    correct: string;
    incorrect: string;
    partial: string;
  };

  // Competitor Intelligence — sidebar group + submenu labels for the
  // license-driven competitor monitoring features. Migrated from the legacy
  // `hahow.*` namespace in T12. Required keys; only zh-TW + en are fully
  // translated, the other 11 locales reuse English as a placeholder until PM
  // confirms localized copy.
  competitorIntelligence: {
    title: string;
    menu: {
      trackedKeywords: string;
      competitorCourses: string;
      instructorCandidates: string;
      configs: string;
    };
    // T9 — PM 後台 / 平台設定。Required keys; only zh-TW + en are localized,
    // the other 11 locales reuse English placeholders (PM confirms copy later).
    configs: {
      title: string;
      addPlatform: string;
      editPlatform: string;
      deleteConfirm: string;
      fields: {
        platform: string;
        enabled: string;
        config: string;
        createdAt: string;
        updatedAt: string;
      };
      actions: {
        edit: string;
        delete: string;
      };
      configHelp: string;
      saveSuccess: string;
      deleteSuccess: string;
      configMustBeJson: string;
      // T1.1 leftover keys for full string coverage of configs.tsx
      tagOn: string;
      tagOff: string;
      cancelText: string;
      requiredField: string;
      saveFailedFallback: string;
      deleteFailedFallback: string;
      platformPlaceholder: string;
      configJsonPlaceholder: string;
    };
    // T1.1 — keyword tracking page (tracked-keywords.tsx)
    trackedKeywords: {
      title: string;
      subtitle: string;
      add: string;
      modalTitle: string;
      deleteConfirm: string;
      columns: {
        keyword: string;
        platforms: string;
        category: string;
        active: string;
        inactive: string;
        activeColumn: string;
        created: string;
        actions: string;
      };
      fields: {
        keyword: string;
        platforms: string;
        category: string;
        active: string;
      };
      placeholders: {
        keyword: string;
        platforms: string;
        category: string;
      };
      validation: {
        keywordRequired: string;
        platformsRequired: string;
      };
      toasts: {
        created: string;
        deleted: string;
        createFailed: string;
        deleteFailed: string;
      };
      actions: {
        create: string;
        cancel: string;
        delete: string;
      };
    };
    // T1.1 — competitor courses listing page (competitor-courses.tsx)
    competitorCourses: {
      title: string;
      loadError: string;
      columns: {
        title: string;
        platform: string;
        instructor: string;
        category: string;
        students: string;
        price: string;
        rating: string;
        detected: string;
        course: string;
      };
      actions: {
        open: string;
      };
    };
    // T1.1 — instructor candidates listing page (instructor-candidates.tsx)
    instructorCandidates: {
      title: string;
      loadError: string;
      columns: {
        name: string;
        platform: string;
        topic: string;
        followers: string;
        score: string;
        status: string;
        channel: string;
      };
      actions: {
        open: string;
      };
      // status enum is currently rendered raw as a string; provide common
      // values seen in the data so locales can localize them.
      statuses: {
        pending: string;
        reviewing: string;
        approved: string;
        rejected: string;
      };
    };
  };

  // User Research — sidebar group + submenu labels for the user-research
  // feature module. Migrated from the legacy `hahow.*` namespace in T12.
  userResearch: {
    title: string;
    menu: {
      researchSessions: string;
    };
    // T1.1 — research-sessions.tsx
    researchSessions: {
      title: string;
      loadError: string;
      columns: {
        id: string;
        name: string;
        taskType: string;
        status: string;
        mode: string;
        responses: string;
        created: string;
      };
      // taskType is rendered as an integer (0/1/2/...). Locale files map
      // each integer key to a human-readable label. researchMode is
      // rendered as a free-form string Tag — no enum mapping needed.
      taskTypes: {
        '0': string;
        '1': string;
        '2': string;
        '3': string;
      };
      statuses: {
        '0': string;
        '1': string;
        '2': string;
        '3': string;
      };
    };
  };

  // Platform-admin Tenant management (PR7 Tasks 7.6-7.9). Optional so the 11
  // non-zh-TW/en locales can defer translation; PR8 backfills the remaining
  // locales. Pages must access via `t.tenants?.foo || 'Foo'`.
  tenants?: {
    title: string;
    list: string;
    new: string;
    detail: string;
    fields: {
      name: string;
      subdomain: string;
      description: string;
      isActive: string;
      firstAdminEmail: string;
      withChannelVex: string;
      role: string;
      memberCount: string;
      createdAt: string;
      defaultLocale: string;
      llmConfig: string;
      databaseConnection: string;
      industry: string;
    };
    actions: {
      edit: string;
      disable: string;
      create: string;
      addMember: string;
      removeMember: string;
      changeRole: string;
    };
    tabs: {
      info: string;
      members: string;
      audit: string;
      industryTools: string;
    };
    industryTools: {
      industryLabel: string;
      industryHint: string;
      poolPreview: string;
      additions: string;
      removals: string;
      coreToolDisabled: string;
      saveSuccess: string;
      saveFailed: string;
      loadFailed: string;
      tableTool: string;
      tableSource: string;
      tableDescription: string;
      industries: {
        general: string;
        education: string;
        retail: string;
        gaming: string;
        finance: string;
        healthcare: string;
        long_term_care: string;
      };
    };
    channelVexEnabled: string;
    inactive: string;
    subdomainHelp: string;
    industryPlaceholder: string;
    llmConfigCreateDisabledHint: string;
    activationLink: string;
    activationLinkNote: string;
    addMemberTitle: string;
    changeRoleTitle: string;
    removeMemberConfirm: string;
    disableTenantTitle: string;
    disableTenantConfirm: string;
    createSuccess: string;
    createSuccessRedirect: string;
    createFailed: string;
    updateSuccess: string;
    updateFailed: string;
    deleteSuccess: string;
    deleteFailed: string;
    memberAddSuccess: string;
    memberAddFailed: string;
    memberRoleChanged: string;
    memberRemoved: string;
    invitationSent: string;
    noPermission: string;
    noPermissionDesc: string;
    auditAction: string;
    auditActor: string;
    auditPayload: string;
    auditTime: string;
    immutable: string;
  };

  // KB retrieval observability dashboard (ENH-08 PR 16)
  // Surfaces aggregate KB retrieval health (latency, hit rate, fallback rate)
  // and the top zero-result queries; rendered under /dashboard/admin/kb-observability.
  admin: {
    kbObservability: {
      title: string;
      totalQueries: string;
      zeroRate: string;
      fallbackRate: string;
      p95Ms: string;
      p95Trend: string;
      hitRateTrend: string;
      topZeroQueries: string;
      accessDeniedTitle: string;
      accessDeniedDescription: string;
      tableHash: string;
      tableCount: string;
      // ENH-07 PR25 — dual-embed monitor widget
      dualEmbedMonitor: string;
      withRewriterHitRate: string;
      withoutRewriterHitRate: string;
      sampleN: string;
      dualEmbedRecommended: string;
      // Optional: shown when either cohort has < MIN_COHORT_SAMPLE events.
      // Falls back to an English default if a locale doesn't define it.
      dualEmbedInsufficientData?: string;
    };
    // KB Retrieval Pipeline Settings (PR 17 + 2026-05-17 UI). All optional
    // so locales not yet translated fall back to the English defaults
    // baked into the page component.
    kbRetrievalConfig?: {
      title?: string;
      subtitle?: string;
      // Top-of-page guidance (added 2026-05-17 — operator-friendly intro,
      // quick-start presets, and field tooltips so the page is usable
      // without referring to the spec docs)
      introTitle?: string;
      introDescription?: string;
      introLinkObservability?: string;
      presetsTitle?: string;
      presetsDescription?: string;
      presetDefault?: string;
      presetDefaultTip?: string;
      presetConversational?: string;
      presetConversationalTip?: string;
      presetEnterprise?: string;
      presetEnterpriseTip?: string;
      // Tooltips on the advanced numeric knobs
      rewriterContextTurnsTip?: string;
      hydeMaxTokensTip?: string;
      vectorWeightTip?: string;
      keywordWeightTip?: string;
      rrfKTip?: string;
      gateParamTip?: string;
      rerankCandidateTip?: string;
      rerankTopTip?: string;
      rerankChunkTruncateTip?: string;
      accessDeniedTitle?: string;
      accessDeniedDescription?: string;
      noActiveTenantTitle?: string;
      noActiveTenantDescription?: string;
      saveButton?: string;
      saveSuccess?: string;
      saveError?: string;
      lastUpdated?: string;
      rewriterSection?: string;
      rewriterDescription?: string;
      rewriterEnabledLabel?: string;
      rewriterLlmConfigIdLabel?: string;
      rewriterContextTurnsLabel?: string;
      hydeSection?: string;
      hydeDescription?: string;
      hydeEnabledLabel?: string;
      hydeLlmConfigIdLabel?: string;
      hydeMaxTokensLabel?: string;
      searchSection?: string;
      strategyLabel?: string;
      strategyVector?: string;
      strategyHybrid?: string;
      vectorWeightLabel?: string;
      keywordWeightLabel?: string;
      rrfKLabel?: string;
      gateSection?: string;
      gateMethodLabel?: string;
      gateMethodFixed?: string;
      gateMethodScoreDrop?: string;
      gateMethodPercentile?: string;
      gateMethodNone?: string;
      gateParamLabel?: string;
      gateMethodHybridHint?: string;
      rerankSection?: string;
      rerankEnabledLabel?: string;
      rerankKindLabel?: string;
      rerankKindLlm?: string;
      rerankKindCrossEncoder?: string;
      rerankCandidateLabel?: string;
      rerankTopLabel?: string;
      rerankLlmConfigIdLabel?: string;
      rerankChunkTruncateLabel?: string;
    };
    // Phase 2 D4 — Tutor Image admin library + prompt blacklist.
    // 20 keys covering both tabs + filters + modals + toasts.
    tutorImages?: {
      title?: string;
      subtitle?: string;
      tabImages?: string;
      tabBlacklist?: string;
      filterTrigger?: string;
      filterConcept?: string;
      filterIncludeDeleted?: string;
      filterRefresh?: string;
      colPrompt?: string;
      colTrigger?: string;
      colSize?: string;
      colCreated?: string;
      colDeleted?: string;
      colActions?: string;
      actionSoftDelete?: string;
      actionRestore?: string;
      confirmSoftDelete?: string;
      blacklistAddButton?: string;
      blacklistPatternLabel?: string;
      blacklistMatchTypeLabel?: string;
      blacklistMatchSubstring?: string;
      blacklistMatchRegex?: string;
      blacklistRegexPlatformOnly?: string;
      blacklistReasonLabel?: string;
      blacklistScopeLabel?: string;
      blacklistScopeTenant?: string;
      blacklistScopePlatform?: string;
      blacklistColCreatedBy?: string;
      blacklistConfirmDelete?: string;
      emptyImages?: string;
      emptyBlacklist?: string;
      toastDeleted?: string;
      toastRestored?: string;
      toastBlacklistCreated?: string;
      toastBlacklistDeleted?: string;
      toastError?: string;
      // Phase 2 D5 — cleanup dry-run preview (Item #6 PR-C).
      cleanupPreviewButton?: string;
      cleanupPreviewTitle?: string;
      cleanupPreviewSubtitle?: string;
      cleanupColLiveBytes?: string;
      cleanupColCandidates?: string;
      cleanupColHardPending?: string;
      cleanupOverBy?: string;
      cleanupEmpty?: string;
      // Phase 2 D6 — admin-triggered cleanup execution + confirm dialog.
      cleanupExecuteButton?: string;
      cleanupConfirmTitle?: string;
      cleanupConfirmBody?: string;
      cleanupConfirmOk?: string;
      cleanupExecuteToastSuccess?: string;
      cleanupExecuteToastFail?: string;
      cleanupExecuteResultSummary?: string;
    };
    // Phase 2 Lane D — Tenant Usage / Quota dashboard
    // (/dashboard/admin/tenant-usage). Cards + chart + 3 top-N tables + quota
    // edit modal. Optional so untranslated locales fall back to English.
    tenantUsage?: {
      title?: string;
      subtitle?: string;
      tabs?: {
        summary?: string;
        detail?: string;
      };
      cards?: {
        monthly?: string;
        weekly?: string;
        daily?: string;
        currentQuota?: string;
        usagePercent?: string;
        outOfLimit?: string;
      };
      charts?: {
        usageTrend?: {
          title?: string;
          yAxis?: string;
          xAxis?: string;
        };
      };
      tables?: {
        topModels?: {
          title?: string;
          colModel?: string;
          colCost?: string;
          colRequests?: string;
          empty?: string;
        };
        topUsers?: {
          title?: string;
          colUser?: string;
          colCost?: string;
          colRequests?: string;
          empty?: string;
        };
        topTools?: {
          title?: string;
          colTool?: string;
          colCalls?: string;
          colErrors?: string;
          colP95?: string;
          empty?: string;
        };
      };
      actions?: {
        editQuota?: string;
        refresh?: string;
        cancel?: string;
        save?: string;
      };
      alerts?: {
        softCapReached?: string;
        hardCapReached?: string;
        overQuotaTooltip?: string;
      };
      modal?: {
        title?: string;
        hardCapAction?: {
          label?: string;
          log_only?: string;
          throttle?: string;
          block?: string;
        };
        softCapPercent?: string;
        alertEmails?: string;
        monthlyTokenLimit?: string;
        monthlyUsdLimit?: string;
        weeklyTokenLimit?: string;
        weeklyUsdLimit?: string;
        dailyTokenLimit?: string;
        dailyUsdLimit?: string;
        tpmLimit?: string;
        rpmLimit?: string;
      };
      empty?: {
        noQuotaSet?: string;
        noData?: string;
      };
      overage?: {
        title?: string;
        overageTokens?: string;
        overageCost?: string;
        callCount?: string;
      };
      accessDeniedTitle?: string;
      accessDeniedDescription?: string;
    };
    // Phase 3 Lane E — Agent Turns list + detail
    // (/dashboard/admin/agent-turns). Optional so untranslated locales fall
    // back to English baked into the page component.
    agentTurns?: {
      title?: string;
      intro?: string;
      filters?: {
        status?: string;
        runtime?: string;
        tenant?: string;
        from?: string;
        to?: string;
        search?: string;
        reset?: string;
      };
      statuses?: {
        ok?: string;
        running?: string;
        max_iterations?: string;
        error?: string;
        turn_timeout?: string;
        stuck?: string;
        quota_exceeded?: string;
      };
      columns?: {
        id?: string;
        tenant?: string;
        startedAt?: string;
        runtime?: string;
        iterations?: string;
        status?: string;
        model?: string;
        costUsd?: string;
        actions?: string;
      };
      detail?: {
        title?: string;
        metadata?: string;
        llmCalls?: string;
        toolCalls?: string;
        noLlmCalls?: string;
        noToolCalls?: string;
        backToList?: string;
      };
      empty?: string;
      accessDeniedTitle?: string;
      accessDeniedDescription?: string;
      // Phase 3 Postdeploy — inline help (intro banner + tooltips). Optional
      // so any locale missing this block still renders the page without
      // crashing; consumer guards `labels?.help?.intro` etc.
      help?: {
        intro?: {
          title?: string;
          description?: string;
        };
        statuses?: {
          ok?: string;
          running?: string;
          max_iterations?: string;
          error?: string;
          turn_timeout?: string;
          stuck?: string;
          quota_exceeded?: string;
          circuit_open?: string;
        };
        columns?: {
          id?: string;
          tenant?: string;
          startedAt?: string;
          runtime?: string;
          iterations?: string;
          status?: string;
          costUsd?: string;
        };
        runtimes?: {
          insightvex?: string;
          channelvex?: string;
          tutor?: string;
          'async-ask'?: string;
        };
      };
    };
    // Phase 3 Lane E — System Resilience page (/dashboard/admin/system-resilience)
    // 3 kill-switch cards + breaker state table + dbpool inflight table.
    systemResilience?: {
      title?: string;
      intro?: string;
      autoRefresh?: string;
      killSwitches?: {
        quotaEnforcement?: string;
        reaper?: string;
        breaker?: string;
        dbpoolThreshold?: string;
        lastReload?: string;
        howToChange?: string;
        modes?: {
          off?: string;
          shadow?: string;
          enforce?: string;
        };
      };
      breakers?: {
        title?: string;
        global?: string;
        tenant?: string;
        columns?: {
          provider?: string;
          model?: string;
          tenantId?: string;
          state?: string;
          fails?: string;
          ttl?: string;
        };
        states?: {
          closed?: string;
          halfOpen?: string;
          open?: string;
        };
        empty?: string;
      };
      dbpool?: {
        title?: string;
        columns?: {
          tenantId?: string;
          connectionId?: string;
          requested?: string;
          alertPending?: string;
        };
        empty?: string;
        alertPendingYes?: string;
        alertPendingNo?: string;
      };
      redisUnavailable?: string;
      runbookLink?: string;
      accessDeniedTitle?: string;
      accessDeniedDescription?: string;
      // Phase 3 Postdeploy — inline help (intro banner + tooltips).
      help?: {
        intro?: {
          title?: string;
          description?: string;
        };
        howToConfigure?: string;
        modes?: {
          off?: string;
          shadow?: string;
          enforce?: string;
        };
        cards?: {
          quotaEnforcement?: string;
          reaper?: string;
          breaker?: string;
          dbpoolThreshold?: string;
        };
        breakers?: {
          columns?: {
            state?: string;
            fails?: string;
            ttl?: string;
          };
        };
        dbpool?: {
          columns?: {
            requested?: string;
            alertPending?: string;
          };
        };
      };
    };
    /**
     * Intent pre-classifier observability dashboard (Phase 3).
     * Surfaces routing distribution + unknown-bucket drill-down +
     * threshold readout under /dashboard/admin/intent-routing.
     */
    intentRouting?: {
      title: string;
      subtitle: string;
      // Intro section (mirrors kb-observability pattern — operator-friendly)
      introTitle: string;
      introDescription: string;
      // Summary cards
      totalTurns: string;
      workflowStrongRate: string;
      docsStrongRate: string;
      unknownRate: string;
      // Charts
      routeDistribution: string;
      confidenceDistribution: string;
      unknownQueriesTitle: string;
      unknownQueriesDescription: string;
      // Table columns
      colTimestamp: string;
      colTenant: string;
      colQuery: string;
      colLayer1Flag: string;
      // Threshold readout
      thresholdsTitle: string;
      thresholdsDescription: string;
      thresholdHigh: string;
      thresholdMedium: string;
      stickyTtlDays: string;
      metricsRetentionDays: string;
      thresholdsNotice: string;
      // Date-range picker
      dateRangeLast7d: string;
      dateRangeLast30d: string;
      dateRangeCustom: string;
      // Access gates (mirror kb-observability)
      accessDeniedTitle: string;
      accessDeniedDescription: string;
    };
  };
  // Phase 2 Lane D — ChannelVex agent runtime messages surfaced to end-users
  // (rendered server-side by lib/channelvex/quota-reply.ts; client keys live
  // here for parity and any future client-side surfacing).
  channelvex?: {
    /** Quota-exceeded reply (interpolates `{adminEmail}` when available). */
    quota_exceeded?: string;
    /**
     * LTC Epic 2 Task 2.8 — Long-Term Care admin surface.
     * Currently scoped to the Residents CRUD page at /dashboard/ltc/residents.
     */
    ltc?: {
      residents?: {
        pageTitle: string;
        pageDescription: string;
        columns: {
          alias: string;
          externalId: string;
          condition: string;
          bedNumber: string;
          status: string;
          createdAt: string;
          actions: string;
        };
        status: {
          active: string;
          discharged: string;
          all: string;
        };
        actions: {
          create: string;
          edit: string;
          delete: string;
          save: string;
          cancel: string;
        };
        modal: {
          createTitle: string;
          editTitle: string;
          deleteConfirm: string;
        };
        form: {
          aliasLabel: string;
          aliasPlaceholder: string;
          aliasRequired: string;
          externalIdLabel: string;
          externalIdPlaceholder: string;
          conditionLabel: string;
          conditionPlaceholder: string;
          bedNumberLabel: string;
          bedNumberPlaceholder: string;
          statusLabel: string;
        };
        toast: {
          createSuccess: string;
          updateSuccess: string;
          deleteSuccess: string;
          error: string;
        };
        filter: {
          statusLabel: string;
        };
        empty: string;
      };
      /**
       * LTC Epic 3 Task 3.7-client — incident reports admin surface.
       * Page: /dashboard/ltc/incidents.
       */
      incidents?: {
        pageTitle: string;
        pageDescription: string;
        columns: {
          type: string;
          severity: string;
          resident: string;
          reporter: string;
          occurredAt: string;
          reportedAt: string;
          status: string;
          escalationLevel: string;
          actions: string;
        };
        types: {
          fall: string;
          choking: string;
          medication: string;
          elopement: string;
          other: string;
        };
        severities: {
          low: string;
          medium: string;
          high: string;
          critical: string;
        };
        status: {
          unacked: string;
          escalating: string;
          acknowledged: string;
          closed: string;
        };
        escalationLevels: {
          level0: string;
          level1: string;
          level2: string;
        };
        filters: {
          all: string;
          statusLabel: string;
        };
        actions: {
          viewDetail: string;
          acknowledge: string;
          close: string;
        };
        modal: {
          detailTitle: string;
          timelineLabel: string;
          closeTitle: string;
          followUpNotesPlaceholder: string;
        };
        timeline: {
          reported: string;
          escalated: string;
          acknowledged: string;
          closed: string;
        };
        toast: {
          acknowledgeSuccess: string;
          closeSuccess: string;
          error: string;
        };
        empty: string;
      };
      /**
       * LTC Epic 4 Task 4.5-client — caregiver high-stress flag triage.
       * Page: /dashboard/ltc/high-stress.
       */
      highStress?: {
        title: string;
        intro: string;
        columns: {
          flaggedAt: string;
          residentId: string;
          familyEndUserId: string;
          riskScore: string;
          reviewStatus: string;
          actions: string;
        };
        statuses: {
          pending: string;
          confirmed: string;
          false_positive: string;
          resolved: string;
        };
        triggerKinds: {
          time_window: string;
          keyword: string;
          consecutive: string;
          bpsd: string;
        };
        filters: {
          all: string;
          statusLabel: string;
        };
        actions: {
          review: string;
          submit: string;
          cancel: string;
        };
        modal: {
          title: string;
          riskScore: string;
          triggerReasons: string;
          reviewNotes: string;
          statusLabel: string;
          reviewNotesPlaceholder: string;
          sourceConversation: string;
          flaggedAtLabel: string;
        };
        empty: string;
        fetchError: string;
        reviewSuccess: string;
        reviewError: string;
      };
      /**
       * LTC Epic 5 Tasks 5.7e + 5.7f — family binding admin surface.
       * Page: /dashboard/ltc/residents/detail/:id.
       *
       * Drives:
       *  - the resident detail page's family-binding section (mint QR, copy
       *    code, countdown to expiry).
       *  - the LINE reply templates used by `server/src/lib/channelvex/
       *    message-router.ts` when a code is consumed (5.7f); the server-side
       *    pass that wires them in is separate.
       */
      familyBinding?: {
        pageTitle: string;
        pageDescription: string;
        backToList: string;
        residentMeta: {
          alias: string;
          externalId: string;
          condition: string;
          bedNumber: string;
          status: string;
          createdAt: string;
        };
        slots: {
          primary: string;
          backup: string;
        };
        roles: {
          family_primary: string;
          family_backup: string;
        };
        channels: {
          line: string;
        };
        actions: {
          generateQr: string;
          copyCode: string;
        };
        status: {
          /** Interpolates `{minutes}` and `{seconds}`. */
          expiresIn: string;
          expired: string;
          unbound: string;
        };
        /**
         * Phase 4.2 — labels for the "currently bound" panel rendered when the
         * resident GET returns an existing ResidentBinding for this slot.
         */
        currentBinding: {
          endUserId: string;
          boundAt: string;
        };
        modal: {
          title: string;
          targetChannelLabel: string;
          roleLabel: string;
          mintButton: string;
          cancel: string;
        };
        helpText: {
          intro: string;
          mintHint: string;
        };
        toast: {
          copySuccess: string;
          copyError: string;
          fetchError: string;
          mintError: string;
        };
        /**
         * LINE reply template snippets (Task 5.7f). Consumed server-side by
         * the message router on `code_consumed`. Stored here so all 13 locales
         * own the wording in one place; server-side i18n hookup is out of
         * scope for the 5.7e UI commit.
         */
        success: {
          primary: string;
          backup: string;
        };
        error: {
          expired: string;
          consumed: string;
          invalid: string;
          roleReplaced: string;
          quotaExceeded: string;
        };
      };
      /**
       * LTC Epic 5 Task 5.8 — Interview knowledge review admin surface.
       * Page: /dashboard/ltc/interviews.
       *
       * Drives the ListenME interview review board:
       *  - Left: completed ListenME interview tasks (taskType=7, status=2).
       *  - Right: BusinessDocument(docType='INTERVIEW_KNOWLEDGE') entries
       *    extracted by the ListenME worker, with Approve / Reject actions
       *    that PATCH the document's reviewStatus.
       */
      interviews?: {
        pageTitle: string;
        helpText: {
          intro: string;
        };
        columns: {
          taskName: string;
          externalId: string;
          completedAt: string;
          entryCount: string;
        };
        entry: {
          category: string;
          authorityLevel: {
            family: string;
            staff: string;
            guideline: string;
          };
          reviewStatus: {
            pendingReview: string;
            published: string;
            rejected: string;
          };
        };
        actions: {
          approve: string;
          reject: string;
        };
        success: {
          approved: string;
          rejected: string;
        };
        error: {
          fetchFailed: string;
        };
        empty: {
          noInterviews: string;
        };
      };
    };
  };
};

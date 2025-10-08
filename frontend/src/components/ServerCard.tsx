
import { useState, useEffect } from 'react';
import {
    Box, Typography, Card, CardContent, CardActions, Button,
    CircularProgress, Paper, Chip, Tooltip, LinearProgress, Select, MenuItem, FormControl, InputLabel,
    Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle
} from '@mui/material';
import Grid from '@mui/material/Grid'; // Explicit v1 import
import {
    CloudUpload as CloudUploadIcon, Dns as DnsIcon, Lan as LanIcon,
    PowerSettingsNew as PowerSettingsNewIcon, Replay as ReplayIcon, Computer as ComputerIcon,
    SettingsEthernet as SettingsEthernetIcon, Badge as BadgeIcon, Storage as StorageIcon, Delete as DeleteIcon
} from '@mui/icons-material';
import * as api from '../api';
import { StatusTree, Subsystem, ServerConfig, ServerPackageListResponse } from '../api';
import { useSnackbar } from '../contexts/SnackbarProvider';

const StatusChip = ({ status }: { status: string }) => {
    let color: "success" | "warning" | "error" | "info" | "default" = "default";
    if (status === 'ALIVE' || status === 'RUNNING') color = 'success';
    else if (status === 'CREATING') color = 'info';
    else if (status === 'DEAD' || status === 'SHUTDOWN') color = 'error';
    else if (status === 'ROLLING_BACK' || status === 'CLOSING') color = 'warning';
    return <Chip label={status} color={color} size="small" sx={{ fontWeight: 'bold', height: 'auto', fontSize: '0.75rem' }} />;
};

const ServiceNode = ({ name, details }: { name: string, details: Subsystem }) => {
    const hasSubsystems = details.subsystem && Object.keys(details.subsystem).length > 0;
    const hasConnectionInfo = details.IP || details.port || details.serverName || details.databaseName;
    return (
        <Paper variant="outlined" sx={{ p: 1.5, mb: 1, backgroundColor: '#2a2a2a' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="subtitle1" component="div" sx={{ display: 'flex', alignItems: 'center', fontWeight: 'bold' }}>
                    {name === 'MMDB' ? <DnsIcon sx={{ mr: 1, fontSize: '1.2rem' }} /> : <LanIcon sx={{ mr: 1, fontSize: '1.2rem' }} />}
                    {name}
                </Typography>
                <StatusChip status={details.status} />
            </Box>
            {hasConnectionInfo && (
                 <Box sx={{ pt: 1, mt: 1, borderTop: '1px solid #424242' }}>
                    <Grid container spacing={1}>
                        {details.IP && <Grid item xs={12}><Box sx={{ display: 'flex', alignItems: 'center' }}><ComputerIcon sx={{ mr: 1, fontSize: '1rem', color: 'text.secondary' }} /><Typography variant="body2">{details.IP}</Typography></Box></Grid>}
                        {details.port && <Grid item xs={12}><Box sx={{ display: 'flex', alignItems: 'center' }}><SettingsEthernetIcon sx={{ mr: 1, fontSize: '1rem', color: 'text.secondary' }} /><Typography variant="body2">{details.port}</Typography></Box></Grid>}
                        {details.serverName && <Grid item xs={12}><Box sx={{ display: 'flex', alignItems: 'center' }}><BadgeIcon sx={{ mr: 1, fontSize: '1rem', color: 'text.secondary' }} /><Typography variant="body2">{details.serverName}</Typography></Box></Grid>}
                        {details.databaseName && <Grid item xs={12}><Box sx={{ display: 'flex', alignItems: 'center' }}><StorageIcon sx={{ mr: 1, fontSize: '1rem', color: 'text.secondary' }} /><Typography variant="body2">{details.databaseName}</Typography></Box></Grid>}
                    </Grid>
                </Box>
            )}
            {hasSubsystems && (
                <Box sx={{ mt: 1.5, pl: 1.5, borderLeft: '1px solid #555' }}>
                    {Object.entries(details.subsystem).map(([subName, subDetails]) => (
                        <ServiceNode key={subName} name={subName} details={subDetails} />
                    ))}
                </Box>
            )}
        </Paper>
    );
};

interface ServerCardProps {
    server: ServerConfig;
    onDelete: (server: ServerConfig) => void; // Changed to pass ServerConfig
}

export const ServerCard = ({ server, onDelete }: ServerCardProps) => {
    const [mergedStatus, setMergedStatus] = useState<StatusTree | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [actionLoading, setActionLoading] = useState<boolean>(false);
    const [availablePackages, setAvailablePackages] = useState<string[]>([]);
    const [selectedPackage, setSelectedPackage] = useState<string>('');
    const showSnackbar = useSnackbar();

    // State for action confirmation dialog
    const [openActionDialog, setOpenActionDialog] = useState(false);
    const [actionToConfirm, setActionToConfirm] = useState<{ type: 'close' | 'rollback'; handler: () => Promise<any>; name: string } | null>(null);

    const serverState = mergedStatus?.HasServer?.status || (mergedStatus && Object.values(mergedStatus)[0]?.status) || 'UNKNOWN';
    const isIdle = serverState === 'DEAD' || serverState === 'SHUTDOWN';

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [statusRes, connRes, listRes] = await Promise.all([
                    api.getStatus(server.url),
                    api.getConnection(server.url),
                    api.getList(server.url) // Fetch available packages
                ]);
                const statusData = statusRes.data.serverStatus;
                const connData = connRes.data.connectionInfo;
                const packages = Object.keys(listRes.data.serverPackage);
                setAvailablePackages(packages);
                if (!selectedPackage && packages.length > 0) {
                    setSelectedPackage(packages[0]); // Select first package by default
                }

                const mergeDetails = (statusNode: Subsystem, connNode: any): Subsystem => {
                     if (!statusNode) return statusNode;
                    const newDetails: Partial<Subsystem> = { IP: connNode?.IP, port: connNode?.port, serverName: connNode?.serverName, databaseName: connNode?.databaseName };
                    const mergedNode = { ...statusNode, ...newDetails };
                    if (statusNode.subsystem && Object.keys(statusNode.subsystem).length > 0) {
                        mergedNode.subsystem = {};
                        for (const key in statusNode.subsystem) {
                            const nextConnNode = connNode?.[key] || connNode?.subsystem?.[key];
                            mergedNode.subsystem[key] = mergeDetails(statusNode.subsystem[key], nextConnNode);
                        }
                    }
                    return mergedNode;
                };
                const mergedData: StatusTree = {};
                for (const key in statusData) { if (connData[key]) mergedData[key] = mergeDetails(statusData[key], connData[key]); }
                setMergedStatus(mergedData);
            } catch (err) {
                setMergedStatus(null);
                setAvailablePackages([]); // Clear packages on error
            } finally {
                setLoading(false);
            }
        };
        fetchData();
        const intervalId = setInterval(fetchData, 5000);
        return () => clearInterval(intervalId);
    }, [server.url, selectedPackage]);

    const handleAction = async (action: () => Promise<any>, actionName: string) => {
        setActionLoading(true);
        try {
            await action();
            showSnackbar(`'${actionName}' action initiated for "${server.name}"`, 'info');
        } catch (err: any) {
            showSnackbar(err.response?.data?.detail || `'${actionName}' action failed.`, 'error');
        } finally {
            setTimeout(() => setActionLoading(false), 2000);
        }
    };

    const handleCreate = () => {
        if (!selectedPackage) {
            showSnackbar('Please select a package to create.', 'warning');
            return;
        }
        handleAction(() => api.createServer(server.url, selectedPackage), 'Create');
    };

    // Confirmation dialog handlers
    const confirmAction = (type: 'close' | 'rollback', handler: () => Promise<any>, name: string) => {
        setActionToConfirm({ type, handler, name });
        setOpenActionDialog(true);
    };

    const handleConfirmAction = () => {
        if (actionToConfirm) {
            handleAction(actionToConfirm.handler, actionToConfirm.name);
            setOpenActionDialog(false);
            setActionToConfirm(null);
        }
    };

    const handleCloseActionDialog = () => {
        setOpenActionDialog(false);
        setActionToConfirm(null);
    };

    return (
        <Card sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
             <CardContent sx={{ flexGrow: 1, p: 1.5 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                    <Box>
                        <Typography variant="h6" component="div" noWrap>{server.name}</Typography>
                        <Tooltip title={server.url}>
                            <Typography variant="caption" sx={{ color: 'text.secondary' }} noWrap>{server.url}</Typography>
                        </Tooltip>
                    </Box>
                    <Button size="small" onClick={() => onDelete(server)} sx={{minWidth: 'auto'}}><DeleteIcon fontSize="small" /></Button> {/* Pass full server object */}
                </Box>
                {loading ? <CircularProgress size={24} /> : !mergedStatus ? <Typography color="error" variant="body2">Connection failed.</Typography> : (
                    Object.entries(mergedStatus).map(([name, details]) => (
                        <ServiceNode key={name} name={name} details={details} />
                    ))
                )}
            </CardContent>
            <CardActions sx={{ justifyContent: 'space-around', p: 1, borderTop: '1px solid #333' }}>
                {isIdle ? (
                    <FormControl variant="outlined" size="small" sx={{ minWidth: 120, mr: 1 }}>
                        <InputLabel>Package</InputLabel>
                        <Select
                            value={selectedPackage}
                            onChange={(e) => setSelectedPackage(e.target.value as string)}
                            label="Package"
                            disabled={actionLoading || availablePackages.length === 0}
                        >
                            {availablePackages.map(pkg => (
                                <MenuItem key={pkg} value={pkg}>{pkg}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                ) : null}
                 <Button size="small" color="success" startIcon={<CloudUploadIcon />} onClick={handleCreate} disabled={actionLoading || !isIdle || !selectedPackage}>Create</Button>
                 <Button size="small" color="warning" startIcon={<ReplayIcon />} onClick={() => confirmAction('rollback', () => api.rollbackServer(server.url), 'Rollback')} disabled={actionLoading || !isIdle || serverState === 'DEAD' || serverState === 'SHUTDOWN'}>Rollback</Button>
                 <Button size="small" color="error" startIcon={<PowerSettingsNewIcon />} onClick={() => confirmAction('close', () => api.closeServer(server.url), 'Close')} disabled={actionLoading || !isIdle || serverState === 'DEAD' || serverState === 'SHUTDOWN'}>Close</Button>
            </CardActions>
            {actionLoading && <LinearProgress sx={{width: '100%'}}/>}

            {/* Action Confirmation Dialog */}
            <Dialog
                open={openActionDialog}
                onClose={handleCloseActionDialog}
                aria-labelledby="action-dialog-title"
                aria-describedby="action-dialog-description"
            >
                <DialogTitle id="action-dialog-title">{`Confirm ${actionToConfirm?.name}`}</DialogTitle>
                <DialogContent>
                    <DialogContentText id="action-dialog-description">
                        Are you sure you want to {actionToConfirm?.type} server "{server.name}"?
                        This action might change the server's state.
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleCloseActionDialog}>Cancel</Button>
                    <Button onClick={handleConfirmAction} autoFocus color={actionToConfirm?.type === 'close' ? 'error' : 'warning'}>{actionToConfirm?.name}</Button>
                </DialogActions>
            </Dialog>
        </Card>
    );
};


import { useState, useEffect, useRef } from 'react';
import {
    Box, AppBar, Toolbar, Typography, CssBaseline, ThemeProvider, createTheme,
    Container, TextField, Button, Alert, Paper, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle
} from '@mui/material';
import Grid from '@mui/material/Grid'; // Explicit v1 import
import { Add as AddIcon } from '@mui/icons-material';
import { ServerCard } from './components/ServerCard';
import { ServerConfig } from './api';
import * as api from './api';
import { useSnackbar } from './contexts/SnackbarProvider';

// --- Theme ---
const darkTheme = createTheme({
    palette: {
        mode: 'dark',
        primary: {
            main: '#90caf9',
        },
        background: {
            default: '#121212',
            paper: '#1e1e1e',
        },
        text: {
            primary: '#e0e0e0',
            secondary: '#b0b0b0',
        }
    },
});

// --- Main App Component ---
function App() {
    const [servers, setServers] = useState<ServerConfig[]>([]);
    const [newServerUrl, setNewServerUrl] = useState<string>('');
    const [newServerName, setNewServerName] = useState<string>('');
    const showSnackbar = useSnackbar();
    const [isConfigLoaded, setIsConfigLoaded] = useState(false); // New state to track if initial config is loaded

    // State for delete confirmation dialog
    const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
    const [serverToDelete, setServerToDelete] = useState<ServerConfig | null>(null);

    // Effect for initial loading of config from the personal backend
    useEffect(() => {
        api.getAppConfig()
            .then(response => {
                setServers(response.data.servers || []);
                setIsConfigLoaded(true); // Set to true after successful load
            })
            .catch(err => {
                if (err.response && err.response.status === 404) setServers([]);
                else showSnackbar("Could not connect to the personal backend (http://localhost:8080).", 'error');
                setIsConfigLoaded(true); // Also set to true on error, so saving can proceed for user changes
            });
    }, []); // Runs only once on mount

    // Effect for saving config when servers list changes
    useEffect(() => {
        if (!isConfigLoaded) { // Only save if config has been loaded
            return;
        }
        api.saveAppConfig(servers).catch(err => showSnackbar("Failed to save server list.", 'error'));
    }, [servers, isConfigLoaded]); // Add isConfigLoaded to dependencies

    const handleAddServer = () => {
        if (newServerUrl && newServerName && !servers.some(s => s.url === newServerUrl)) {
            try {
                new URL(newServerUrl);
                const newServers = [...servers, { url: newServerUrl, name: newServerName }];
                setServers(newServers);
                showSnackbar(`Server "${newServerName}" added.`, 'success');
                setNewServerUrl('');
                setNewServerName('');
            } catch (e) { showSnackbar('Invalid URL format.', 'warning'); }
        }
    };

    // Open delete confirmation dialog
    const confirmDeleteServer = (server: ServerConfig) => {
        setServerToDelete(server);
        setOpenDeleteDialog(true);
    };

    // Execute delete after confirmation
    const handleDeleteServer = () => {
        if (serverToDelete) {
            setServers(servers.filter(s => s.url !== serverToDelete.url));
            showSnackbar(`Server "${serverToDelete.name}" removed.`, 'info');
            setOpenDeleteDialog(false);
            setServerToDelete(null);
        }
    };

    const handleCloseDeleteDialog = () => {
        setOpenDeleteDialog(false);
        setServerToDelete(null);
    };

    return (
        <ThemeProvider theme={darkTheme}>
            <CssBaseline />
            <AppBar position="static">{/* ... */}</AppBar>
            <Container sx={{ mt: 4 }}>
                <Paper sx={{ p: 2, mb: 4 }}>
                     <Typography variant="h6" gutterBottom>Add New Server</Typography>
                    <Box sx={{ display: 'flex', gap: 2 }}>
                        <TextField fullWidth label="Server Name" variant="standard" value={newServerName} onChange={(e) => setNewServerName(e.target.value)} />
                        <TextField fullWidth label="Server URL" variant="standard" value={newServerUrl} onChange={(e) => setNewServerUrl(e.target.value)} />
                        <Button variant="contained" onClick={handleAddServer} startIcon={<AddIcon />}>Add</Button>
                    </Box>
                </Paper>

                <Grid container spacing={2}>
                    {servers.map(server => (
                        <Grid item key={server.url} xs={12} sm={6} md={4} lg={3}>
                            <ServerCard server={server} onDelete={confirmDeleteServer} />
                        </Grid>
                    ))}
                </Grid>
            </Container>

            {/* Delete Confirmation Dialog */}
            <Dialog
                open={openDeleteDialog}
                onClose={handleCloseDeleteDialog}
                aria-labelledby="alert-dialog-title"
                aria-describedby="alert-dialog-description"
            >
                <DialogTitle id="alert-dialog-title">{"Confirm Deletion"}</DialogTitle>
                <DialogContent>
                    <DialogContentText id="alert-dialog-description">
                        Are you sure you want to delete server "{serverToDelete?.name}" ({serverToDelete?.url})?
                        This action cannot be undone.
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleCloseDeleteDialog}>Cancel</Button>
                    <Button onClick={handleDeleteServer} autoFocus color="error">Delete</Button>
                </DialogActions>
            </Dialog>
        </ThemeProvider>
    );
}

export default App;

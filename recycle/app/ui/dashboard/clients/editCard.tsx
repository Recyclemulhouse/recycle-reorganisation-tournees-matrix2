import React, { useState, useEffect } from 'react';
import { TrashIcon, XMarkIcon } from '@heroicons/react/24/outline';
import type { ClientData } from '@/app/lib/definition';
import { deleteEntreprise, updateClientData, ajouterDisponibilites, archiveEntreprise } from '@/app/lib/actionsClients';
import { format } from 'date-fns';
import { Switch, TextField, Accordion, AccordionSummary, AccordionDetails, Typography, MenuItem, Select, InputLabel, FormControl, Dialog, DialogActions, DialogTitle, Button, ThemeProvider, createTheme } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import dayjs, { Dayjs } from 'dayjs';
import { useClientData } from '@/app/contexte/clientDataContexte';
import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import AdresseAutoComplete from './AdresseAutoComplete';
import ClickableMap from './ClickableMap';

const markerIcon = L.icon({
  iconUrl: '/marker.png',
  iconSize: [30, 40],
  iconAnchor: [15, 40],
});

const theme = createTheme({
  palette: {
    primary: { main: '#166534' },
  },
});

const DEPOT_COORDS: [number, number] = [47.761960679744554, 7.3594077260622095];

interface TimeRange {
  debut: Dayjs | null;
  fin: Dayjs | null;
}

interface ScheduleDay {
  matin: TimeRange;
  apresMidi: TimeRange;
  enabled: boolean;
}

type Schedule = Record<string, ScheduleDay>;

interface EditCardProps {
  client: ClientData;
  isOpen: boolean;
  onClose: () => void;
}

const EditCard = ({ client, isOpen, onClose }: EditCardProps) => {
  const [formData, setFormData] = useState(client);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [mapEditMode, setMapEditMode] = useState(false);
  const { getDisponibilitesByEntreprise } = useClientData();
  const disponibilites = getDisponibilitesByEntreprise(client.entreprise);

  const createDayjsTime = (time: string | undefined) => (time ? dayjs(`1970-01-01T${time}`) : null);

  const [schedule, setSchedule] = useState<Schedule>({
    lundi: { matin: { debut: null, fin: null }, apresMidi: { debut: null, fin: null }, enabled: false },
    mardi: { matin: { debut: null, fin: null }, apresMidi: { debut: null, fin: null }, enabled: false },
    mercredi: { matin: { debut: null, fin: null }, apresMidi: { debut: null, fin: null }, enabled: false },
    jeudi: { matin: { debut: null, fin: null }, apresMidi: { debut: null, fin: null }, enabled: false },
    vendredi: { matin: { debut: null, fin: null }, apresMidi: { debut: null, fin: null }, enabled: false },
  });

  useEffect(() => {
    if (isOpen) {
      const sanitizeClient = (client: ClientData): ClientData => ({
        ...client,
        raison_sociale: client.raison_sociale || '',
        contact_principal: client.contact_principal || '',
        role_contact_principal: client.role_contact_principal || 'Autre',
        email_principal: client.email_principal || '',
        tel_principal: client.tel_principal || '',
        adresse_site: client.adresse_site || '',
        contact_site: client.contact_site || '',
        tel_contact_site: client.tel_contact_site || '',
        acces: client.acces || '',
        contact_facturation: client.contact_facturation || '',
        tel_facturation: client.tel_facturation || '',
        email_facturation: client.email_facturation || '',
        adresse_facturation: client.adresse_facturation || '',
        info_facturation: client.info_facturation || '',
        info_generale: client.info_generale || '',
        ville: client.ville || '',
        code_postal: client.code_postal || '',
        pays: client.pays || 'France',
      });

      setFormData(sanitizeClient(client));
      setMapEditMode(false);

      const initialSchedule: Schedule = { ...schedule };

      if (disponibilites) {
        disponibilites.forEach((dispo) => {
          const jourKey = dispo.jour.toLowerCase();
          initialSchedule[jourKey] = {
            enabled: Boolean(dispo.matin_debut || dispo.apresmidi_debut),
            matin: {
              debut: createDayjsTime(dispo.matin_debut),
              fin: createDayjsTime(dispo.matin_fin),
            },
            apresMidi: {
              debut: createDayjsTime(dispo.apresmidi_debut),
              fin: createDayjsTime(dispo.apresmidi_fin),
            },
          };
        });
      }

      setSchedule(initialSchedule);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, client.entreprise]);

  const handleClientChange = (e: any) => {
    const target = e.target;
    const name = target.name;
    const value = target.type === 'checkbox' ? target.checked : target.value;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleRoleChange = (event: any) => {
    setFormData((prev) => ({ ...prev, role_contact_principal: event.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const disponibilites = Object.entries(schedule).map(([jour, { matin, apresMidi, enabled }]) => ({
      jour,
      matin_debut: enabled && matin.debut ? matin.debut.format('HH:mm') : null,
      matin_fin: enabled && matin.fin ? matin.fin.format('HH:mm') : null,
      apresmidi_debut: enabled && apresMidi.debut ? apresMidi.debut.format('HH:mm') : null,
      apresmidi_fin: enabled && apresMidi.fin ? apresMidi.fin.format('HH:mm') : null,
      current: true,
    }));

    try {
      await updateClientData(formData);
      await ajouterDisponibilites(formData.entreprise, disponibilites);
    } catch (err) {
      console.error('Erreur lors de la mise à jour', err);
    }

    onClose();
  };

  const toggleDay = (day: keyof Schedule) => {
    setSchedule((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        enabled: !prev[day].enabled,
      },
    }));
  };

  const updateTime = (
    day: keyof Schedule,
    period: 'matin' | 'apresMidi',
    timeType: 'debut' | 'fin',
    time: Dayjs | null,
  ) => {
    setSchedule((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        [period]: {
          ...prev[day][period],
          [timeType]: time,
        },
      },
    }));
  };

  const confirmDelete = async () => {
    await archiveEntreprise(client.entreprise);
    setIsDeleteOpen(false);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <ThemeProvider theme={theme}>
      <div className="fixed top-0 inset-0 bg-black bg-opacity-40 z-20 overflow-auto">
        <div className="relative m-auto bg-white p-6 rounded-lg max-w-5xl w-full shadow-lg">
          <XMarkIcon className="w-6 h-6 text-black absolute top-2 right-2 cursor-pointer" onClick={onClose} />
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="fixed bottom-5 right-10 z-30">
              <div className="bg-white rounded-full p-3 shadow-lg">
                <button type="submit" className="bg-green-800 text-white px-6 py-2 rounded-full hover:bg-green-900 transition">
                  Enregistrer
                </button>
              </div>
            </div>

            <h2 className="text-2xl font-bold text-center">Modifier le client</h2>
            <div className="space-y-4">
              <TextField
                label="Date d'installation"
                type="date"
                name="date_installation"
                value={format(new Date(formData.date_installation), 'yyyy-MM-dd')}
                onChange={handleClientChange}
                InputLabelProps={{ shrink: true }}
                fullWidth
              />
              <h3 className="text-lg font-semibold border-b pb-1">Informations principales</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <TextField label="Raison sociale" name="raison_sociale" value={formData.raison_sociale} onChange={handleClientChange} fullWidth />
                <TextField label="Contact principal" name="contact_principal" value={formData.contact_principal} onChange={handleClientChange} fullWidth />
                <FormControl fullWidth>
                  <InputLabel>Rôle contact principal</InputLabel>
                  <Select name="role_contact_principal" value={formData.role_contact_principal} onChange={handleClientChange} label="Rôle contact principal">
                    <MenuItem value="Gérant">Gérant</MenuItem>
                    <MenuItem value="DG">DG</MenuItem>
                    <MenuItem value="Resp. QSE">Resp. QSE</MenuItem>
                    <MenuItem value="Autre">Autre</MenuItem>
                  </Select>
                </FormControl>
                <TextField label="Email" name="email_principal" value={formData.email_principal} onChange={handleClientChange} fullWidth />
                <TextField label="Téléphone" name="tel_principal" value={formData.tel_principal} onChange={handleClientChange} fullWidth />
                <TextField label="Adresse site" name="adresse_site" value={formData.adresse_site} onChange={handleClientChange} fullWidth />
                {/* Nouveaux champs Code postal, Ville, Pays */}
                <TextField label="Code Postal" name="code_postal" value={formData.code_postal} onChange={handleClientChange} fullWidth />
                <TextField label="Ville" name="ville" value={formData.ville} onChange={handleClientChange} fullWidth />
                <TextField label="Pays" name="pays" value={formData.pays} onChange={handleClientChange} fullWidth />
                <TextField
                  label="Point GPS (optionnel)"
                  name="point_gps"
                  value={formData.point_gps || ''}
                  onChange={handleClientChange}
                  fullWidth
                  placeholder="47.743816, 7.341296"
                  helperText="Coordonnées Google Maps (priorité sur l'adresse)"
                />
                <TextField label="Contact site" name="contact_site" value={formData.contact_site} onChange={handleClientChange} fullWidth />
                <TextField label="Téléphone site" name="tel_contact_site" value={formData.tel_contact_site} onChange={handleClientChange} fullWidth />
                <TextField label="Accès" name="acces" value={formData.acces} onChange={handleClientChange} fullWidth />
              </div>

              <h3 className="text-lg font-semibold border-b pb-1">Facturation</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <TextField label="Contact facturation" name="contact_facturation" value={formData.contact_facturation} onChange={handleClientChange} fullWidth />
                <TextField label="Email facturation" name="email_facturation" value={formData.email_facturation} onChange={handleClientChange} fullWidth />
                <TextField label="Tel facturation" name="tel_facturation" value={formData.tel_facturation} onChange={handleClientChange} fullWidth />
                <TextField label="Adresse facturation" name="adresse_facturation" value={formData.adresse_facturation} onChange={handleClientChange} fullWidth />
                <TextField label="Infos facturation" name="info_facturation" value={formData.info_facturation} multiline rows={2} onChange={handleClientChange} fullWidth />
              </div>

              <h3 className="text-lg font-semibold border-b pb-1">Infos générales</h3>
              <TextField label="Infos générales" name="info_generale" value={formData.info_generale} multiline rows={3} onChange={handleClientChange} fullWidth />

              <h3 className="text-lg font-semibold border-b pb-1">Seaux et CA</h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <TextField label="Seaux 5L" name="nb_seaux_theorique_5l" type="number" value={formData.nb_seaux_theorique_5l || 0} onChange={handleClientChange} fullWidth />
                <TextField label="Seaux 22L" name="nb_seaux_theorique_22l" type="number" value={formData.nb_seaux_theorique_22l || 0} onChange={handleClientChange} fullWidth />
                <TextField label="Seaux 120L" name="nb_seaux_theorique_120l" type="number" value={formData.nb_seaux_theorique_120l || 0} onChange={handleClientChange} fullWidth />
                <TextField label="CA Théorique (€)" name="chiffre_affaire_theorique" type="number" value={formData.chiffre_affaire_theorique || 0} onChange={handleClientChange} fullWidth />
              </div>
              <div className="space-y-2">
                {!mapEditMode && (
                  <button
                    type="button"
                    onClick={() => setMapEditMode(true)}
                    className="mb-2 px-4 py-1 text-sm bg-green-700 text-white rounded shadow hover:bg-green-800"
                  >
                    Modifier la position
                  </button>
                )}

                {mapEditMode && (
                  <AdresseAutoComplete
                    value={formData.adresse_site}
                    onSelect={(addr, lat, lng) =>
                      setFormData((prev) => ({
                        ...prev,
                        adresse_lat: lat,
                        adresse_lng: lng,
                      }))
                    }
                  />
                )}

                <MapContainer
                  center={[formData.adresse_lat || DEPOT_COORDS[0], formData.adresse_lng || DEPOT_COORDS[1]]}
                  zoom={15}
                  style={{ height: '300px', width: '100%' }}
                  scrollWheelZoom={false}
                >
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap contributors" />
                  <Marker position={[formData.adresse_lat || DEPOT_COORDS[0], formData.adresse_lng || DEPOT_COORDS[1]]} icon={markerIcon} />
                  {mapEditMode && (
                    <ClickableMap
                      lat={formData.adresse_lat || DEPOT_COORDS[0]}
                      lng={formData.adresse_lng || DEPOT_COORDS[1]}
                      onUpdate={(lat, lng) => setFormData((prev) => ({ ...prev, adresse_lat: lat, adresse_lng: lng }))}
                    />
                  )}
                </MapContainer>
              </div>

              <Accordion>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography>Horaires de collecte</Typography></AccordionSummary>
                <AccordionDetails>
                  <LocalizationProvider dateAdapter={AdapterDayjs}>
                    {Object.keys(schedule).map((day) => (
                      <div key={day} className="mb-4">
                        <div className="flex items-center mb-1">
                          <Switch checked={schedule[day].enabled} onChange={() => toggleDay(day as keyof Schedule)} />
                          <span className="ml-2 font-semibold capitalize">{day}</span>
                        </div>
                        {schedule[day].enabled && (
                          <div className="ml-4">
                            <div className="flex gap-4 items-center mb-2">
                              <span className="w-20">Matin :</span>
                              <TimePicker label="Début" value={schedule[day].matin.debut} onChange={(val) => updateTime(day as keyof Schedule, 'matin', 'debut', val)} format="HH:mm" />
                              <TimePicker label="Fin" value={schedule[day].matin.fin} onChange={(val) => updateTime(day as keyof Schedule, 'matin', 'fin', val)} format="HH:mm" />
                            </div>
                            <div className="flex gap-4 items-center">
                              <span className="w-20">Après-midi :</span>
                              <TimePicker label="Début" value={schedule[day].apresMidi.debut} onChange={(val) => updateTime(day as keyof Schedule, 'apresMidi', 'debut', val)} format="HH:mm" />
                              <TimePicker label="Fin" value={schedule[day].apresMidi.fin} onChange={(val) => updateTime(day as keyof Schedule, 'apresMidi', 'fin', val)} format="HH:mm" />
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </LocalizationProvider>
                </AccordionDetails>
              </Accordion>
            </div>

            <div className="flex justify-between items-center mb-4">
              <button type="button" onClick={() => setIsDeleteOpen(true)} className="flex items-center gap-2 text-red-700 hover:text-red-900">
                <TrashIcon className="w-5 h-5" /> Archiver
              </button>
            </div>

            <Dialog open={isDeleteOpen} onClose={() => setIsDeleteOpen(false)}>
              <DialogTitle>Archiver l&apos;entreprise {client.raison_sociale} ?</DialogTitle>
              <DialogActions>
                <Button onClick={() => setIsDeleteOpen(false)} color="primary">Annuler</Button>
                <Button onClick={confirmDelete} color="error">Archiver</Button>
              </DialogActions>
            </Dialog>
          </form>
        </div>
      </div>
    </ThemeProvider>
  );
};

export default EditCard;

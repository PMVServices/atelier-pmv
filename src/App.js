import React, { useState, useCallback, useEffect, useRef } from "react";
import {genHtml, imprimerFiche, telechargerZip, apercuRapport, afficherApercu, telechargerHtml, lancerImpression} from "./pdfUtils";
import {cleNr, cleNrJust} from "./etapeNr";
import {INTERTITRES_TRAME, sousParties, cleSousPartieJust} from "./sousParties";
import {genHtmlPageDeGarde} from "./pageDeGarde";
import {genHtmlEntreeVierge} from "./entreeVierge";
import {BoutonPageDeGardeChantier} from "./pageDeGardeChantier";
import PageNonConformites from "./PageNonConformites";
import {exporterRapportDocx} from "./rapportDocx";
import {exporterRapportCheminee} from "./rapportLivretDocx";
import {chargerConfigRapports} from "./configRapports";
import {typeGenerique} from "./rapportPerso";
import {CLES_NOTES, RUBRIQUES_NOTES, notesFiche} from "./rapportNotes";
import {LegendesCtx, useLegendes, FenetreLegende} from "./LegendesPhotos";
import {sansLegendes} from "./legendes";
import {lirePlanningLibre, modifierPlanningLibre, nouvelIdLibre, estIdLibre} from "./planningLibre";
import {apercuRapportCheminee} from "./rapportLivretHtml";
import {MATERIEL_CHEMINEE_DEFAUT, VERDICTS_CHEMINEE, PHOTOS_RAPPORT_CHEMINEE, SERIES_RAPPORT_CHEMINEE, valeursDepartRapportCheminee, resoudrePhotosCheminee} from "./rapportCheminee";
import {SUPA_URL,SUPA_KEY,H,db,etatAppareil,surAppareil,deconnecterAppareil} from "./supabase";
import {NoticeActivation} from "./Activation";
import {ScanDemande} from "./Stock";
import {ChampContact} from "./Contacts";
import {chargerParamsApp, configMailDepuisParams, envoyerViaEmailJS, composerResume, verifierResumeQuotidien, notifierDemande, NOMS_JOURS} from "./Alertes";
import PageCalendrier from "./Calendrier";
import {useSuiviClients, PageSuiviClients, DashboardCommercial} from "./SuiviClients";
import PageClients, {ouvrirClient} from "./Clients";
import PageSuiviCheminees, {conserverLigneCheminee} from "./PageSuiviCheminees";
import PageTensionCourroie from "./PageTensionCourroie";
import VueDossiers from "./Dossiers";
import {useAlertesDossiers, phraseAvant as phraseAvantCommande} from "./dossiersCommandes";
import {PanneauResumeCommercial, verifierResumeCommercial} from "./ResumeCommercial";
import {LectureCtx, PersonneCtx, EcranCode, EcranChargement, EcranQui, EcranPremierDemarrage, EcranConnexionAppareil, MenuPersonne, PageAcces, PROFILS, lirePersonnes, ecrirePersonnes, nomComplet, nomCourt, CLE_SESSION, CLE_DERNIERE, CLE_PIN} from "./Acces";
import {departAtelierDefaut, materielControleDefaut, MATERIEL_CONTROLE_DEFAUT, naturePompe,descriptifPompeDefaut, estPompeDip, garnitureAbsente, DIP_DESCRIPTIF_DEFAUT, DIP_POMPE_TEXTE_DEFAUT, dipConclusionDefaut, capturesFiche, reglagesAdxFiche, estVentilateurSeul, descriptifVentilateurDefaut, travauxVentilateurDefaut} from "./rapportModele";
import {useDepotImages, styleDepot, CroixPhoto, supprimerPhotoEnBase, supprimerPhotosDeFiche, ConfirmerSuppressionPhoto, avecSouris, SourcesPhoto, Visionneuse} from "./Photos";
import {COULEUR_CHANTIER, ListeChantier, CaseEntretienAtelier, normaliserDE, htmlChantier, STATUTS_MATERIEL, lireMateriel, PhotosDeLaFiche} from "./Chantier";
import {CHAMPS_CHEMINEE, ETAPES_CHEMINEE} from "./Cheminee";
import {ETAPE_QUALITE, champsQualite} from "./controleQualite";
import {champsAvecDemandes, declarerFichePompe, adapterSansMoteur, estSansMoteur, ETAPES_MOTEUR, etapeDeFin, dateFinHistorique, categoriesDuType, CATEGORIES_DEMANDEES, placerCommandesDansSuivi, avecObservationsChantier} from "./demandesFiche";
import {controlePortee} from "./tolerances";
import {champsHpEtuvage} from "./etuvage";
import {TYPE_CHEMINEE, prefixeNumero, normaliserNumero} from "./railClients";
import PageStockRail, {synchroniserIsolateursRail, supprimerMouvementsRailFiche, chargerClientsRail} from "./Rail";
import {appliquerConfig, chargerConfig, surChangementConfig, appliquerStatuts} from "./configFiches";
import PageMaintenance from "./Maintenance";
import {creerVerrou, BATTEMENT_MS, useVerrous, verrouDeAutrui, idAppareil} from "./verrouFiche";
import {lireStock, trouverArticle, sousMini, useEtatStock, suivieParStock} from "./stockLien";
import {comparerPieces, choixProposes, enregistrerPieces, lirePieces, etatDeStatut, statutDeEtat, aCommander, attendue, figee, peutPasserEnCommande, appliquerSuite, CHAMPS_ECRITS_PAR_SUIVI, prisDuStock, FICHES_CLOSES, avecCles} from "./suiviPieces";
import {stockEnPause, alerteStock} from "./stockFige";
import {useArchivage, SectionArchivage, CarteArchivage, BandeauArchive} from "./Archivage";
import {estArchivee, nomArchive} from "./archivePhotos";
import {PiecesDesFiches} from "./Reception";
import VueMateriel, {useToutesDemandes} from "./VueMateriel";
import {useInfosFiches, piecesACommander, famille, referenceIncomplete} from "./materiel";
import {controleVibration} from "./vibrations";
import {messageSeuil} from "./seuils";
import ProgrammerAgenda, {SynchroAgenda} from "./ProgrammerAgenda";
import {champsDelai, echeanceDe, echeanceActive, echeanceFixe, joursOuvresRestants, CASES_DELAI, dateIso, attendDevis} from "./delai";
import {lireAgenda, libTravail, titreEvenement, modifierAgenda as modifierAgendaGoogle} from "./googleAgenda";
import {qteEff, miniEff, maxiEff, estPrincipal, libelleGroupe} from "./stockGroupes";
import AideDevis from "./AideDevis";
import PageHeures from "./PageHeures";

const LOGO_B64 = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCABjAN0DASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD9U6KKKAGt61FJMlvGzuyoq/eZqlPAr85P2zv2pdc8V6xq/wAPPD8V7o2iWkrWupTTI8NxfSf3B/ch/wDQ/wDcrqw+HniZ8kTuwWDnjKvJA+0Phb8bND+MGpeJ4/D2brS9CuksjqX/ACwuZtm9wnqqZT5vevSGTeOa+RP2DL7Rvh1+zrJq+v6pp+h2+pavczedqFwlsm1NkPVyP+edJ8av2wJHu59A+Hs8cm35LjXc74x/1x/v/wC/0rSWG5q0qVLodM8DOpip0MOvhPpPxj8RPDPgCxE/iDW7PSY8fIt1MA7/AO6n3n/CvhL9sL9psePNQ8NW/wAP9XvLa10e4e+kvoFe3Zrj7ibN4GdieZ/33XAX1pc65eT3+oXNxf6jN873V0+93/4HXL65o/l7/kr1cPg40ZczPpcDlNHDz56nvSPsD9mf9uDT/iE9r4Y8eSQaN4lcbLbUAdltfuO3+xN/s/df+D+4Pr1WG3gD8K/CzxfcWPh+Brq+uFtbZeAzda9A+E//AAVw1/4W+Gn8P3nheTxpbwvstL7UtV8maKH+4f3L7/qz1yY/D0qL5qZ5OcYHDYZ89Gf/AG6fsxRX5Ox/8FxNTHD/AAgtZP8Ad8QuP/batWx/4LiWzDF58H5I/wDrj4h/+5q8c+ZP1Nor819N/wCC3HgZuNR+G3iG1/69byCf/wBC2V2+h/8ABZH4Gaoqi+0/xfo79zcabC6/+Q53oA+8aK+VvDP/AAU0/Zz8SMEX4iRaZJ/zz1LTrmH/AMf8vZ+tew+Ev2ivhb46VF8P/Efwvq8rDiG11eB5P++N+6gD0iioo5VkjVkberfxLUtABRRRQAUUUUAFFFFABRRRQAUUUUAFcV8Svit4R+D/AIdk17xn4j0/w1pa5xPfTBN/+yiffd/9hATXzz+3R+3fpH7KfhuHSNJjt9b+IeqQl7TT3b9zaQ9PtM+P4c/cTq5B7A1+JnxW+L/jH43eLLnxH4216617VJicSXEnyQrn7kKfdRP9hMCgD9PvjJ/wWY8O6fdSad8LfCVz4kud+xdU1xjbWze6Qp87/wDAtlfO37TfxM8QQ+H73xlrtzC3jDWpoYTJAnyI+z59iP8AwIieX+NfKfwM0Fde+LnhezlXfD9sSWT/AHU+c/8AoNez/tjXM2t+MvCPhu1HziFpRH/tzSbP/adejh+eFKU4H0GB5qOHq1ofF8Jzfwq0mf4jeKG8X+I4451jfba2+z5C6gfNs9Ov/AzXp3jX9pDQvh2sllYRjW9ZT70Kv+4iPo7/APsicV4r4+8fR+F9PTwx4emMf2eLybm5jP8A44vp/te9c54f+Dus+ILNLgT2UNu39+bd/wCg5rvlOUF7LD+9L7R6Mq1Wivq+D96f2pGj4r/aQ8f+LpG83XJtNtXP/Htpn+jIP++Pm/WvWbP9ofSvBvwh8O27zNr3iV7d90LzFxD+8f8A1r9f+AVzHwf+CtpD40mh8WWtpqWlvZv5O6Vwnnb0A7p2317lp37OvgS4sbWR/C1r5jwo/wDrpv8A4uuDmxNGXvniTxWLwcpur8R5T4R+Auu/tGeF7bxlqXih7Y3U0yLaraGRIwj7MJ844rT/AOGCJ/8Aoam/8AP/ALOvfvDPg7/hEtLTStCmu9J0uF3dLW1vJkRN/wB/+Otj7DrH/QY1P/wMeub4vjPGlWnUnzzPzh+LHgJ/hl4/1Xwy939uewaMefs2b98aP93t9+uQ5r9GPEXwD8LeLdYutV1rSP7S1S5/111Pczb3/g/v1lf8Mv8AgP8A6FiL/v8ATf8AxdZ8oc5+fnNHNfoB/wAMx+BP+hWh/wC/03/xdZk37PPgK31j7M3hqDy3tvM/1839/wD36OUOc+EuaOa9Y/aJ+GmnfDjxnDFpAePTL62+0wwO+8xPvKumfbFdD+z58FfD/wAVNF1e81d76OW0uEhT7LMifwZ7oajlL5jzjwf8YfHXw9kjbwv4z17w+EPyLpupzQKP+Ao1fQfw/wD+CpH7QvgTasviy28UWq/8sNfsEm/8fTY//j9dCn7G/g2T/ltq3/A7tP8A4iua8efsd2Nvo81z4av7r+0ETelresjpL/sbx91/rV8pHMfUXw3/AOC3C5WHx/8ADfZ/evPDl5/7Rm/+OV9afDH/AIKP/AD4pLFFaeOIPD9+/H2PxGn2Bx/20f8Adf8Aj9fkD8Ef2bdN8d+Fo9e12/vIo7iWSOG1tdiZ2vs+d36fPUnx2/ZntPht4NXxNotzdyWsUyQXMN1tbZv+46OO26jlDmP6CtM1Kz1qyhu7C6ivLWYbkmt3Do//AAIVe2iv56f2PLfx1eeLNQbwp4413wjp+nw+fcyaNeOnmu3CJs+4c4/jUj5K/RzwX+2B8RPBdolprbW/jPyk/wBZfIlrdP8A8DhTZ/45S5Q5j77or4O+GH7eviDxzdeH9XuLXS4PC+pzI9zH5L+dbw79j/Pv++n/ALJX2z4e8SaX4t0qHVNF1W11nTphmK7sbhJoX+jpUFmxRXin7THxj1L4Q+H9Jk0WGB9Uv7hx/pS7kWFEy5/9ArT/AGdvHHiT4j/D0eIfEaWkUl1cyJbraxbF8lMJ/fP8YegD1iiiigD+bL9qT4ial8Uv2hviH4k1WR3nudYuYYVfrDDE5jhj/wCARoifhXk9fbv/AAUw/ZD1b4K/FTVvH+j2Rk8B+Kbx7sTQodlheP8APJC/9wO+907YOz+CvjDR9FvNevEtLG3e6uH5EcfWgcI8/wAB6Z+zDcLafFqwlfosEx/8cNdH+0h4qnsfjEL+IETQ6XDDDIDjazo2X/8AH2rhvBunap8P/HejXuo2c1nBJKYg8wxww2k/k1af7Q3nv4utbiX/AJaWir/3y7ivV5ZRwn+GR9FDmjl0v5oyPKWyzHNXtJ1y+0S6S4srmW2mTo8b4NUE+Z1r9G9W/YX+H2h6HPqd3pV39mtofOmk+3TV50b8/uHgQ5+b3Nz56+EvjK++IP22zexeS/sbb7VNNCnymHeiFiP+BpX0j8JPGjx3MGia2/8Aos3yW11J/A/9x/8AYr0L4J/sz+Gvg948/tLTLFke+sJrObzrh5o3T5H/AI64rxd8Pf8AhH7xERPMtbyFLqH/AHH/AIK9zD4j6zD2NY+rweKp5pS+p4r4yt8cvE3xc8D+LYLDwR8O/wDhJNHe2R3vvs011++/jT5H+TZXnf8Awtv9pD/ojP8A5R7n/wCLr0/xX+17qPwd0PRbO98GXPicsrRjUIbzyM7PuI6eW/z7K5b/AIeX/wDVKtQ/8GX/ANorxqsZ058kj5jEYeWFn7GZzP8Awtv9pD/ojP8A5R7n/wCLpn/C2/2kP+iOf+Ue5/8Ai66n/h5f/wBUq1D/AMGX/wBoo/4eWf8AVKdQ/wDBl/8AaKw5jn5D1r4Nx+LPGHgdNS8beGT4Y1l5nT7EY3j3p/A+x/nT/wCwrTuvB32rxaibPuab/wC1q6b4HfFaP45fD9PEw0C98OB7l7X7Ne/OH2fxo/8AGnz/APjj11Vrap/wmz/9gr/2tV85HIfnH/wUE0T+w/FnhGPZs36dMf8AyMa3/wBgjS/7R0LxJ/sX8H/ot6t/8FRI0Txx4E2f9Aqb/wBHUf8ABPe6S10LxRv/AOf6D/0W9OPxCl8B87/tNRvY/Hzx3CjttTU5Er6c/YX0m/1T4TeIZbrzZLJNUjSz3/8AXP59n/jle4+Jv2wvg14L8SahoviBJpNXsZvIufL0RJvn/wB/+OvK/jB/wUB8FR+GZrHwDp11c6k6OlvJNZpbWts/9/Z/HSKLvwh06KTwfqKW/wDqUvNW8nZ/19TVsX2lp8Vv2GdQ1V/9LupvDf2p5P8AptbfO/8A4/C9ch+yzdf8WV095W3O8V67vJ/F8711n/BPvxBD4y/Z01jwrdnP2O8udO2f9MLlN/8A6G70SFE5r/gnF4Hjuvhf4v1iVPnvNVS1V/8AYhg3/wDtauh+HuqSeMPB+oa8ZnnS51vUvJ/2IUmdET/vitH9nq6Pwb/YZ1DVbhPIvobbVtQ/7bb3hT/0BK4f9l26x+znoifx/abz/wBHURCRnfsI6wniPQNd0KX95No9/wCcif8ATGb/AOzR/wDvuvD/ABx4k8d/sl/HzxPYeCfE+peF/JvPtFt9hn2RTQuN8e+P7j/I/wDGKs/sX+Ov+EN/aEtLaVilnrIm0+Tnjf8AfT/x9AP+B17L/wAFBvhfL4q8bfD3XtIi33OtBNAm7/v9/wC4/wDHHf8A74oGfQPhP4peNPjl8D/D/jb4izWsmpfZJpEntrfyU+zI7/vnT7m99n8H+xX2l+zJ8Ufh18RvhjpEPw98T2Ou2OnWiQyx27lJ4Wx/y2hf50P+/XwR+1z4ksPg/wDsyzeHtLdE/wBEh8OWmz+5s2P/AOOI9fm54D+IHiL4ZeJbbX/C2tX2g6xbf6q9sZ/LcdAR/tL/ALJ4qAP6f6K/Pb9h3/gp5p/xmutP8DfE77PovjSUiKx1eIeXZ6o39xx/yxlxj/YfnGzhK/QmgoxfE/hnSvGnh+/0TW9NttV0i/h8m5sryISQyof4XU9a/L/9ov8A4Jgr8Jdcn+InwuvPP8MWXmXN/wCHtRm/fWcIRzI8M3/LREH8D/Pwfnev1WU8CsLxvo3/AAkng/XdJ27vttlNbY/30Zf61pRnyTjI3w8/Z1YTP58fj9oV+dN0bWEDS2Cb4W2dI3blD/wMD/xyvP8AxR4wj8V+G9KS7LjU9PbyfMH/AC1ix94/7QK4r9HfjR+zHf8Awf0lE1KwfW/A2qWkO66dd/2Z2T54Zv7nz42P/wCz18WeNv2aIbWY3HhvWYri0b/l21D5JE/4GvD17eIhOrOU6PvRkfU43D1MTKdbCe9CZ4Aq5avorwL+0l8VPH2rLoOt+NNR1LRJoWjurScpslhRPufc9lryPxZ4AvfBtrBLfT26PcfNFFEzN5qf3/pXpH7Lfhg6tqWvam6/u7a3SJG/23fj/wBArzaFKUa8YyPEwVCUcZCEz6E/ZJ+OfjfxV8edb0XxX4mvtZ0zStMufslrdlNkX76FPT+5X0Z4m8nWPB+jzfx2yJ/3w6V8TfAuZ9G/aW8ZeV/DazJ/5Hhr6n0rxB5/h61hf7n2ZKqEeTEkUZTo5j7n8wzR9Ym8HeIbXVbff8j/AL6OP+NP40qG4/4KLfDGzuJIJrXxNHLG21lk05N6uP8AtvWbrF8myuEg0PStY8VaWkulaf8AJNvmnjs4Ud/433vs3vXq4jC+298+rzTL/rK9t/Iehf8ADyb4Uf8APHxJ/wCACf8Ax6j/AIeTfCj/AJ4+JP8AwAT/AOPVak8K+A/+hM8N/wDgqh/+IpknhXwN/wBCZ4e/8FUP/wARXz/Kfn/OesfDT46+H/jF4XPiDw89w9l5z2zx30Wx0dP/ANtKuR+Jkg8bb3f/AJhv/tavMtN1Ww0OwSz0yzt9Nsk+5a2sKQon/AErIvvEc0nidHif/lw/9no5TPnPA/8Agpdqy6p428EOnRdNmH/kasD9jfWLfSfDviXzr+3tHN5DhJ5lTPyP61gftraw+q+NvD0Lt88GmZ2f700hrgPhP4U8IeINO1mbxDqptb+32Gy09rlbRLnn5wZnRwlY1KkaEeZBUqctLmkZ3x4v01D4xeLbmOZZ45r938yN9yt+NcCfave4fglYarrHhVbaxms9E1LUBZy6lb6vDfoWK52LsRNr/K/Wq3jL4c+EvD/9swwQwPJZ+akRbxNC0pZDjPlCHlv9iuP69SnLlOeOOpfAe1fs+69YWHwT0lJdStLeZIrrfG9yiP8AfeuC/Yf+LFj8PvE2u6Xqeox6bb6rFC0Mlw+xPOR/7/b5HNQTfAfw9HN4atYLK61GfV7KC4ffr1tbOjv98JC6b2rDm+C/hnVtT8a+HNBv7y71/Rz52nef8ou0QDz4dmzO9G3emcVEMxoTMIY6lUPd/wBrr42aLH8IbrwtpOpWcl9qMyL9lsnjcJDv3v8Ac+586Vi/sy69YWfwb0y2uNRtLd1ubk+XNcoj/frwW3+F+maL8NdP1nXJLiPW9aulj0uzRtgWEN88z5/zytdh4j+BPhfwzfePLueXVLrSfDq2YhtI5kSaVpk/jcpxzn+CtJY+lGRpLGUoe4eDWmqT6J4kg1K0fy7m0uxcwv8A7SPuU/mK/SXTvi14P+IukaDqtxqWmTmzmh1O2jkuUR7a5RP7n+xveviP4deEPCnxP8d6TotpY6po9u6zNcSSX6XDvsQuuz9ym3p71J4u8H+FdD0e+e1hg+0RttR4/EkNw/3/APnkkPzfnVfXIRl7Ll94qWKhzey+0dz+2p8W7bx7rmi6Fpl/HfWWmxvPcPA+9DM5xj/gCJ/4/XzFzX0Q3wq8DXl5Y2nh6ceJDcImx38QQ2c0kp/g8qSCvEPE2j3Oga9faddW72NzbytE9s7bmjIP3d1XTxMcRL3TShiI1fciZEcjRyKyNsdejV+9X/BNT9pa+/aI+A/leIbhrzxV4XmTTL+5YZa6Qpuhnbr87J8rerxO38VfgnzX6o/8EX/B+oXPhf4p60l5JZWFxeafZROnSSSJJ3f8hOh/4FXQdh+qlFLRQBRvLSDULd7e4hSaGVdro67lZfSvL7j9lX4TXWrf2jJ4B0Q3W7fzajZn/c+5+let81zvjrWn8M+CPEOrRMqS2Nhc3SM/QMkbP/StIynH4GbUp1YaQkZfjD4QeCPiB4Xj8N+JPCekaxocabYrG6tEMcP+5/c/4Divzu8f/BrwH8E/GXiXQvAVnJYaMlxG80E1w8u2bZ86I7/PsT/4uvsZf2rvDx+C9t4uee3GtXEPkJpPmfvDeY+ZNv8AcHL7v7nNfIfg2zuPil8StF0h3ee61S/8y5f/AGN++Z/++N9ephKUoSnOZ9JleFnSnOvW+yfG/wAaPhD8bf2d/Gur+Mbvw1qOi6ZqckkkOuQwx3Vq8MkgdN8mHWNvuff2vXWfs5/FzWvH2h6nY6ij3dxpCJM98if8sncId/51+6ElpDcWzW0kSvAy7GiZflK+lfKvxm/4JufC/wCJUl5qXho3nwz8RXGd9/4XbyYJvaW2B2MOv3NnWuKliJU5854mHxcsPifbHwrqviD5Pv1qfDLwrc+LptRv4vtEcFtshSSD+/TfjT+zv43+ANzZW3imS01a2u9yW+sadv8AJuXQZ+dH+4/+x/3xXxr8Q/iJrcPi69i0vWdQsbSBzCkdndvGny8N9019Biq0Pq/PD7R9lmmMhPL+aj9s/Qj/AIVjf/8APzqH/ff/ANhR/wAKxv8A/n51D/vv/wCwr8zP+FleLf8Aoatb/wDBhN/8XR/wsrxb/wBDVrf/AIMZv/i6+Y5j875D9EvFvwd8U3Wl3T6B4n1TStQRHeHz4YZoX/3/AJK+F/8Aho/4iR3Xnf8ACQnzdmz/AI9of/iK5f8A4WT4s/6GrW//AAYTf/F1zXNLmCMDU8SeJtU8YatNqusXcl9ezHLzSHJNe8/s8/Bnxp498KaprHhfxLpvh62OopYMl8rgSv5e/hvLfna52p95+eK+c8HOK1tO8SatpLWn2PUry0+yXAu7fyLl4/KmGMSpg/K/A+brWUoxnpIcoRn7sj6+sv2W/i144sdA1/SfiHpd/ozb73S76SS6tSmI0eN/J8n5Gcuyp/1zesT4nfBv4meEdHtH1Lx1pmqrreqLocMMAzI8j7Ebzvk3J98etfO1x8X/AB3f3clzceMvEE9zK6O8j6nMXZl+6T8/asyHxr4gtdLTTYtb1KOwS6+2rapeOIRN/wA9dmcb/wDa61n7Cl/IZ+wpfyH1T42/Y5+JWh6poUvijxzo0d2t4NC0aZHuZnNykj/Zo/kh/do6J5yO/wDA6VhXXwB8a3F0/jmw+IFlqWosiSQ30Ec8M0zvp6Xmwb0T/l2mh/77rwuL4wePbNZzH408QR/aIfJlxqk3zp93afn5Hy1W0/4leKtKh8qx8TazYwhopPLtr6WP50RUjbAf+BERV9AielP2cP5TT2dL+Q93+KX7Ofj7TLfwT4h8U+MtNu5fEF3Yafbz3Esw+x/aQ7oXOz7ibH37PuZT1re0f9nX4u3epQalfeN7PQvEmrzDT7m2vriRJEdLVJilz8n8ELx/3/vV8u6x4y1zXlmGqazqOp+a6vJ9runm3uvmbGO/082T/vt/71XZvih4wuFvUk8V626X0nn3e7UZj9pfZs3yZf522fLz24p+ypfDyh7Ol/IfSl98BfiVHcXV4PHdh/wkvhu21K9uLFYJ4Zrf7NHB9pQP5O13/fQp1qla/BP4leKPAeg6r4h8Y2OlaT4osXurWG7tZnZyLqGFI32Q/Iz+dC6f7D188r8TPF0OpNqCeKNah1J3eZ7tdRmWZmfYzuX3Zy2xM+uxKrzfEDxNdT3MsviLVZJrh0eaR76XfM652M53cle3pS9jS/lM/YUv5T69sP2bfjHfXmoafpPxA0mbWdLmjs7+3RJ0eG5cQukMb+R8/wC6m8z5P+ebf7Ofi7Vrm5utQuZLudrm5aV/NldtzO2eWzXQyfGLx5N9h3+NvEL/AGH/AI9M6rN+4/3Pn+X8K7r4E/sifFL9pHUEHg7wrcPpjPibWr7MGnw8/wDPZvvkf3E3t7URpQh8ES40qUPgieb+BPAOt/ErxhpXhjw5ZPqWtapOtvbWyYG5j688L/te1f0RfsrfAXTv2ZvgjoHgaxIurm1Qz6jexoR9qvHwZZOecZAVc/wIleZfsZfsH+FP2S9Ll1N5/wDhJPHl7EIrzWniKJChxmG2T+BP9v77+33R9WVqWFFFJQA2vIP2stYbQf2ePHd0n3/7Mkh/77+T/wBmr18dq4v4rfDjTPi/4H1Twnq0lzDY3yoJHs5Nki7HDqQf95BV0pRhOPOb0JRhVhOR+Otr4j8ivvP9gz4S3NvpN18RdatmSa/X7NpEci/OLb+Of/gZxs/2F/268V+K3/BPfx14Naa68K3Fv4w09RkQn/Rrxf8AgH3G/wCAuP8Acr6u/Yq8Xajr3wgt9A161urHxF4Yk/sq7tr2Fo5lRP8AUttYdNny/wDADX0eNrwnh/3J9nm2Mp1sJfDS9T6JFLRRXzJ8KcX8TPhtofxb8HX/AIa8Q2v2rTLtOdnyPE38Lo38Lr2NfL/7UP8AwTH+HHx006bUvDVvH4E8ZIh2XunRD7Lctjj7RD35/jTD+u/pX2kKKrnfwl88uXkufzQfG/4DeMv2e/GkvhjxppTadfLl4ZkG+G7izjzYn/jWvOua/o1/aw/Zq0b9p/4R6p4X1OOKLV442m0XU5Ey9neY+R/9xvuuv90/TH86t/p0+k31xZ3SGG6t5Xiljb+F0OCPzqSCpzRzRzRzQAc0c0c1r6L4R1zxFJs0rRb/AFZ/7ljavN/6AKAMjmjmvaPC/wCxx8cPFWyTTfhR4rkRvuSXGlS20Z/4HIEr1fwv/wAEq/2ivETI1x4TsNBikOd+qarbf+go7t+lAHyBzRzX6Q+Ev+CJvj2+8tvEnxC8P6Tn7yabbT3rL/335Ne3+Dv+CK3w10zy28S+NfEeuuhyVskhs43+o2O3/j9AH4381b03TbzWLyO2sbaW8uZD8kMMe92/4CK/fnwR/wAE1f2d/A7RvF8PLfWZ16z65czXm7/gDvs/8cr33wr8O/C/gW3+z+GPDmk+Hof+eelWEVsn/jiigD8Afh5+wb8evicY30n4aavaW0xz9p1iNdPjA9R55TP/AAGvqj4Yf8EU/FmptFceP/HOm6DB1az0SF7yb6b32In/AI/X690UAfKXwf8A+CaHwF+EhguT4V/4S7Votv8Ap3iWT7X83r5PEP8A45X1Fa2kFjbJb28SQ28S7EiRdiKtW6KACiiigAooooAKSiigAwD1GaZ5KBt+0bsdaKKAJKKKKACiiigAr81/GH7E3wXvPHGrSzeDPMkm1GZ5GOqXvzFpPmP+u75oooA9W+Gv/BOn9ne+jaS5+HENw4GQZdVvm/nPXrGkfsK/s/6H5X2b4S+GZP8Ar7sxc/8Ao0tRRQB3ug/A/wCHPhoQ/wBkeAPC+lf9eWjW0P8A6CgrtobWGziSKCJYYx0WMbR+lFFAE9FFFABRRRQAUUUUAFFFFABRRRQAUUUUAf/Z";
// LOGO_B64 moved to pdfUtils.js
// LOGO_B64 is in pdfUtils.js;

// Accès : le code de l'appareil (PIN_CODE) n'est demandé qu'une seule fois par appareil ; ensuite l'appli demande seulement qui ouvre (voir Acces.js).
// ADMIN_CODE ne sert plus qu'à créer le premier administrateur, tant qu'aucune personne n'est enregistrée.
const PIN_CODE="3739";
const ADMIN_CODE="2401";
// Suivi des commandes fournisseurs (colonnes, AR PDF, relances, statistiques, dossier surveillé) : désactivé.
// Tout le code et toutes les données (table commandes_fournisseurs…) sont conservés : pour le remettre, passer à true.
// Les demandes de matériel (à commander / à renouveler) vivent dans l'onglet Matériel, avec les pièces des fiches atelier.
const SUIVI_COMMANDES=false;
const NOM_ONGLET_MATERIEL="Matériel";
const DRAFT_KEY="pmv_draft_fiche";
function saveDraft(d){try{sessionStorage.setItem(DRAFT_KEY,JSON.stringify({...d,ts:Date.now()}));}catch(e){}}
function loadDraft(){try{const s=sessionStorage.getItem(DRAFT_KEY);return s?JSON.parse(s):null;}catch(e){return null;}}
function clearDraft(){try{sessionStorage.removeItem(DRAFT_KEY);}catch(e){}}
const TECHNICIENS_FB=["AD","CB","JM","KD","CD","RC","MC","DN","EL","Autre"];
const CATS_FB=["Vue d'ensemble","Plaque moteur","Plaque pompe","Plaque ventilation","Plaque réducteur","Autre plaque","Stator avant","Stator arrière","Rotor","Flasque avant","Flasque arrière","Arbre avant","Arbre arrière","Divers"];
const ROULEMENTS=["608 ZZ C3","608 RSH","6000 ZZ C3","6001 ZZ C3","6002 ZZ C3","6003 ZZ C3","6004 ZZ C3","6005 ZZ C3","6006 ZZ C3","6007 ZZ C3","6008 ZZ C3","6009 ZZ C3","6010 ZZ C3","6011 ZZ C3","6200 ZZ C3","6201 ZZ C3","6202 ZZ C3","6203 ZZ C3","6204 ZZ C3","6205 ZZ C3","6206 ZZ C3","6207 ZZ C3","6208 ZZ C3","6209 ZZ C3","6210 ZZ C3","6211 ZZ C3","6212 ZZ C3","6213 ZZ C3","6214 ZZ C3","6215 ZZ C3","6216 ZZ C3","6217 ZZ C3","6217 C3","6218 ZZ C3","6218 C3","6219 ZZ C3","6219 C3","6300 ZZ C3","6301 ZZ C3","6302 ZZ C3","6303 ZZ C3","6304 ZZ C3","6305 ZZ C3","6306 ZZ C3","6307 ZZ C3","6308 ZZ C3","6309 ZZ C3","6310 ZZ C3","6311 ZZ C3","6312 ZZ C3","6313 ZZ C3","6314 ZZ C3","6315 ZZ C3","6316 ZZ C3","6317 ZZ C3","6317 C3","6318 ZZ C3","6318 C3","6319 ZZ C3","6319 C3","NU 206 C3","NU 208 C3","NU 209 C3","NU 210 C3","NU 212 C3","NU 213 C3","NU 214 C3","NU 215 C3","NU 308 C3","NU 309 C3","NU 310 C3","NU 311 C3","NU 312 C3","NU 313 C3","NU 314 C3","NU 315 C3","NU 316 C3","NU 319 C3","NU 322 C3","Autre"];
const ETAPES=["Entrée","Infos électriques","Information rotation avant démontage","Information matériel au démontage","Information des essais après remontage"];
const STATUTS_CHANTIER=[
  {id:"A_demonter",label:"À démonter",color:"#D73A49",bg:"#FFF5F5"},
  {id:"Devis",label:"Devis",color:"#E8720C",bg:"#FFF8E1"},
  {id:"En_commande",label:"En commande",color:"#1B4F8A",bg:"#EEF4FF"},
  {id:"A_remonter",label:"À remonter",color:"#22863A",bg:"#F0FFF4"},
  {id:"Peinture",label:"Peinture",color:"#0D9488",bg:"#F0FDFA"},
  {id:"Rapport_a_faire",label:"Rapport à faire",color:"#B45309",bg:"#FFF7ED"},
  {id:"Termine",label:"Terminé",color:"#6B7280",bg:"#F5F6F8"},
  {id:"Abandonne",label:"Abandonné",color:"#9B59B6",bg:"#F5EEF8"},
];
// colonnes du planning modifiables par la Maintenance (configFiches.js) : le tableau ci-dessus est remplacé sur place, STATUTS_BASE garde les statuts du code
const STATUTS_BASE=STATUTS_CHANTIER.map(s=>({...s}));
function synchroniserStatuts(){appliquerStatuts(STATUTS_CHANTIER,STATUTS_BASE);if(typeof window!=="undefined")window.__statutsApp=STATUTS_CHANTIER.map(s=>({id:s.id,label:s.label,color:s.color}));}
synchroniserStatuts();
// Étape dont la validation fait automatiquement passer une fiche de "À démonter" à "Devis" :
// dès que tout le matériel nécessaire au démontage est identifié, le devis peut être préparé,
// sans attendre le reste de la fiche (remontage, essais...).
const ETAPE_DECLENCHE_DEVIS={
  "Moteur":"Information matériel au démontage",
  "Pompe":"Mécanique pompe au démontage",
  "Moto-réducteur":"Mécanique réducteur au démontage",
  "Autre":"Information matériel au démontage", // même déroulement que le moteur
  "Ventilateur":"Ventilateur au démontage",
};
// Étape de suivi devis/commande, insérée dynamiquement juste après l'étape ci-dessus
// uniquement quand "Devis / bon de commande nécessaire avant remontage ?" = Oui.
// Tant que les 3 cases ne sont pas toutes cochées, la fiche reste en "Devis" (ou « Devis envoyé ») ;
// dès qu'elles le sont, elle passe automatiquement en "À remonter".
const ETAPE_SUIVI_DEVIS="Suivi devis et commande";
const CHAMPS_SUIVI_DEVIS=[
  {id:"devis_fait",label:"Devis fait",type:"oui_non",required:true},
  {id:"bon_commande_recu",label:"Bon de commande reçu",type:"oui_non",required:true},
  {id:"echeance_fin",label:"Date de fin des travaux (échéance)",type:"date",required:true,condition:{champ:"bon_commande_recu",valeur:"Oui"},note:"Bon de commande reçu : la 1re date ne valait que pour le démontage et le devis, voici la date à laquelle la fiche doit être terminée"},
  {id:"materiel_recu",label:"Matériel reçu",type:"oui_non",required:true},
];
function insererEtapeSuiviDevis(etapes,v,type){
  if(v.devis_necessaire!=="Oui")return etapes;
  const idx=etapes.indexOf(ETAPE_DECLENCHE_DEVIS[type]);
  if(idx===-1)return etapes;
  return [...etapes.slice(0,idx+1),ETAPE_SUIVI_DEVIS,...etapes.slice(idx+1)];
}
function suiviDevisComplet(v){
  return v.devis_fait==="Oui"&&v.bon_commande_recu==="Oui"&&v.materiel_recu==="Oui";
}
const SUPA_URL_STORAGE="https://pupbzngvudprcweukuoi.supabase.co";
const SUPA_KEY_STORAGE="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB1cGJ6bmd2dWRwcmN3ZXVrdW9pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxODY3NDAsImV4cCI6MjA5Nzc2Mjc0MH0.jn025v42M3qNpAKfvy49cdCySBdTqwRz99b1EfaKYoo";
const STORAGE_LIMIT_GO=1;
const STORAGE_ALERT_PCT=70;

const MARQUES_MOTEUR=["WEG","ABB","Siemens","Leroy Sommer","Nidec","Autre"];
const MARQUES_POMPE=["Grundfos","KSB","LOWARA","WILO","XYLEM","FYGT","SALMSON","SIHI","SEEPEX","Autre"];
const siNeuf=v=>v.moteur_neuf==="Oui";
const siAncien=v=>v.moteur_neuf!=="Oui";
// Circlips avant / arrière du moteur : « Oui / Non », puis le nombre (6 au plus) et la taille de CHAQUE circlips (autant de cases que le nombre indiqué).
// Les anciennes cases de texte libre ne restent affichées que dans les fiches qui en contiennent déjà une valeur.
const NB_CIRCLIPS_MAX=6;
const nbCirclips=(v,c)=>{const n=parseInt(v["circlips_"+c+"_nb"],10);return isNaN(n)?0:n;};
function champsCirclips(){
  const out=[];
  [["av","avant","circlips_avant"],["ar","arrière","circlips_arriere"]].forEach(([c,lib,ancien])=>{
    const present="circlips_"+c+"_present";
    const si=v=>siAncien(v)&&v[present]==="Oui";
    out.push({id:present,label:"Circlips "+lib,type:"oui_non",required:v=>!String(v[ancien]||"").trim(),groupe:"circlips_"+c+"_pair",condition:siAncien});
    out.push({id:"circlips_"+c+"_nb",label:"Combien de circlips "+lib,type:"select",options:["1","2","3","4","5","6"],required:true,groupe:"circlips_"+c+"_pair",condition:si});
    for(let k=1;k<=NB_CIRCLIPS_MAX;k++)out.push({id:"circlips_"+c+"_t"+k,label:"Taille du circlips "+lib+" n°"+k,type:"text",required:true,groupe:"circlips_"+c+"_tailles",condition:v=>si(v)&&nbCirclips(v,c)>=k});
  });
  out.push({id:"circlips_avant",label:"Circlips avant (ancienne saisie)",type:"text",required:false,groupe:"circlips",condition:v=>siAncien(v)&&!!String(v.circlips_avant||"").trim()});
  out.push({id:"circlips_arriere",label:"Circlips arrière (ancienne saisie)",type:"text",required:false,groupe:"circlips",condition:v=>siAncien(v)&&!!String(v.circlips_arriere||"").trim()});
  return out;
}
// Accouplement et poulie (demande du 27/10/2026) : présence Oui / Non, puis le type et les dimensions, puis « à changer ? » (Oui : la pièce part dans le matériel à commander, voir detecterPieces).
// Au-dessus de « Présence d'un ventilateur » dans le matériel au démontage du moteur (sfx "", quand siAncien) ; et dans « Mécanique réducteur au démontage » (sfx "_r", lieu "réducteur", quand siReducteurAncien).
function champsAccouplementPoulie(sfx="",quand=siAncien,lieu=""){
  const out=[];
  [["accoup","accouplement","d'un accouplement","Accouplement","Ø extérieur, alésage, longueur…"],["poulie","poulie","d'une poulie","Poulie","Ø, alésage, largeur, nombre de gorges…"]].forEach(([p,g,question,nom,aide])=>{
    const si=v=>quand(v)&&v[p+"_present"+sfx]==="Oui";
    const n=nom+(lieu?" "+lieu:"");
    out.push({id:p+"_present"+sfx,label:"Présence "+question+(lieu?" sur le "+lieu:""),type:"oui_non",required:true,condition:quand});
    out.push({id:p+"_type"+sfx,label:n+" — type",type:"text",required:true,groupe:g+"_dem_pair"+sfx,condition:si});
    out.push({id:p+"_dim"+sfx,label:n+" — dimensions",type:"text",required:true,groupe:g+"_dem_pair"+sfx,note:aide,condition:si});
    out.push({id:p+"_change"+sfx,label:n+" — à changer ?",type:"oui_non",required:true,note:"« Oui » : ajouté au matériel à commander, avec le type et les dimensions",condition:si});
  });
  return out;
}
// Mesures de vibrations de la pompe (p) ou du réducteur (r) avant démontage (demande du 28/10/2026) : question Oui / Non, puis les mêmes infos que pour le moteur
// (vibration avant et arrière en mm/s et en GE, captures SKF). Les cases s'appellent vib_p_… / vib_r_… _avant : l'alerte rouge et la conclusion des rapports (vibrations.js) les reconnaissent.
function champsVibrationsOrgane(p,nom,du){
  const q="mesures_vib_"+p+"_avant";
  const si=v=>v[q]==="Oui";
  const mesure=(cote,lib,mesureId,unite,groupe)=>({id:"vib_"+p+"_"+cote+"_"+mesureId+"_avant",label:"Vibration "+lib+" "+nom+" — "+unite,type:"mesure",unite,required:true,groupe,condition:si});
  return [
    {id:q,label:"Mesures de vibrations "+du,type:"oui_non",required:true,note:"« Oui » : les mêmes mesures que pour le moteur (avant, arrière, captures SKF) ; « Non » : rien de plus"},
    mesure("av","avant","mms","mm/s","vib_"+p+"_avant_rot"),mesure("av","avant","ge","GE","vib_"+p+"_avant_rot"),
    mesure("ar","arrière","mms","mm/s","vib_"+p+"_arriere_rot"),mesure("ar","arrière","ge","GE","vib_"+p+"_arriere_rot"),
    {id:"skf_av_rot_"+p,label:"Screen SKF avant rotation",type:"photo_skf",categorie:"Screen SKF avant "+nom+" au démontage",required:false,condition:si},
    {id:"skf_ar_rot_"+p,label:"Screen SKF arrière rotation",type:"photo_skf",categorie:"Screen SKF arrière "+nom+" au démontage",required:false,condition:si},
  ];
}
const siPompeNeuve=v=>v.pompe_neuve==="Oui";
const siPompeAncienne=v=>v.pompe_neuve!=="Oui";
// Garniture mécanique (demande du 29/10/2026) : une pompe DIP en a toujours une ; une pompe « Autre » n'en a pas forcément -> « Garniture mécanique présente ? » d'abord, les garnitures fixe et mobile seulement si « Oui ».
// Une fiche « Autre » déjà commencée avec des garnitures saisies (question pas encore posée) les garde affichées.
const siGarnitureDemandee=v=>siPompeAncienne(v)&&!estPompeDip(v);
const siGarniture=v=>siPompeAncienne(v)&&(estPompeDip(v)||v.garniture_presente==="Oui"||((v.garniture_presente===undefined||v.garniture_presente==="")&&!!(v.type_gm_fixe||v.type_gm_mobile)));
// roulements de la pompe : question « Roulement avant / arrière pompe » Oui / Non ; avec « Non », tout ce qui concerne ce roulement disparaît (sans réponse, il reste affiché)
const siRoulementAvP=v=>siPompeAncienne(v)&&v.roulement_av_p_present!=="Non";
const siRoulementArP=v=>siPompeAncienne(v)&&v.roulement_ar_p_present!=="Non";
const MARQUES_REDUCTEUR=["SEW-Eurodrive","Bonfiglioli","Nord Drivesystems","Flender","Bauer","Autre"];
const siReducteurNeuf=v=>v.reducteur_neuf==="Oui";
const siReducteurAncien=v=>v.reducteur_neuf!=="Oui";
// Puissance : la valeur reste en texte libre, l'unité se choisit dans une liste (kW par défaut) et est rangée dans "<champ>__unite"
const UNITES_PUISSANCE=["kW","W","CV","HP","kVA"];
// Puissance saisie convertie en kW (null si absente ou illisible). La valeur est en texte libre, l'unité dans "<champ>__unite" (kW par défaut) ;
// le kVA est converti avec un cos φ de 0,8 (approximation, suffisante pour un simple conseil).
function puissanceKw(v,champ){
  const id=champ||"puissance";
  const n=parseFloat(String(v[id]||"").replace(",","."));
  if(isNaN(n)||n<=0)return null;
  const facteur={kW:1,W:0.001,CV:0.7355,HP:0.7457,kVA:0.8}[v[id+"__unite"]||"kW"];
  return n*(facteur===undefined?1:facteur);
}
const PETIT_MOTEUR_KW=4;
// Délai demandé : "Pas de délai demandé" se choisit dans la liste d'unités (la durée n'est alors plus demandée)
// "Ne sais pas encore" compte comme "Non" partout où l'on teste "Oui"
const NE_SAIT_PAS="Ne sais pas encore";
const CHOIX_OUI_NON_NS=["Oui","Non",NE_SAIT_PAS];
const CHAMPS_IDENTITE_COMMUN=["client","marque_moteur","puissance","puissance__unite","vitesse","type_moteur","numero_serie","fixation","tension","materiel_lieu"];
const CHAMPS_IDENTITE_POMPE=["sans_moteur","marque_pompe","modele_pompe","numero_serie_pompe","debit_nominal","pression_nominale","type_fluide","temperature_fluide"];
const CHAMPS_IDENTITE_AUTRE=["type_materiel_libre"];
const CHAMPS_IDENTITE_REDUCTEUR=["marque_reducteur","numero_serie_reducteur","modele_reducteur","type_reducteur","vitesse_sortie","rapport_reduction"];
function champsIdentitePour(typeMateriel){
  if(typeMateriel==="Pompe")return CHAMPS_IDENTITE_COMMUN.concat(CHAMPS_IDENTITE_POMPE);
  if(typeMateriel==="Moto-réducteur")return CHAMPS_IDENTITE_COMMUN.concat(CHAMPS_IDENTITE_REDUCTEUR);
  if(typeMateriel==="Autre")return CHAMPS_IDENTITE_COMMUN.concat(CHAMPS_IDENTITE_AUTRE);
  if(typeMateriel===TYPE_CHEMINEE)return ["client"];
  if(typeMateriel==="Ventilateur")return CHAMPS_IDENTITE_COMMUN.concat(CHAMPS_IDENTITE_VENTILATEUR);
  return CHAMPS_IDENTITE_COMMUN;
}

function suffixerChamps(champs,suf){
  return champs.map(c=>{
    const n={...c,id:c.id+suf};
    if(c.groupe)n.groupe=c.groupe+suf;
    if(c.condition){
      if(Array.isArray(c.condition))n.condition=c.condition.map(cd=>({...cd,champ:cd.champ+suf}));
      else if(typeof c.condition==="object")n.condition={...c.condition,champ:c.condition.champ+suf};
    }
    return n;
  });
}
// Sondes (demande du 29/10/2026) : « Nombre de sonde » donne le nombre de valeurs de résistance demandées (1 si vide, 9 au plus) ; toutes les fiches (moteur, pompe, moto-réducteur, ventilateur, autre matériel).
// Ancienne case « Nombre de sonde » ajoutée dans la Maintenance sur la fiche pompe (id x_mvteiks4np4) : reprise ici (sa valeur compte encore, voir configFiches.js : AJOUTS_REPRIS_PAR_LE_CODE).
const NB_SONDES_MAX=9;
function nombreSondes(v){
  const brut=v.sonde_nombre!==undefined&&v.sonde_nombre!==""?v.sonde_nombre:v.x_mvteiks4np4;
  const n=parseInt(String(brut==null?"":brut).replace(",","."),10);
  return isNaN(n)||n<1?1:Math.min(n,NB_SONDES_MAX);
}
const siSondePresente=v=>v.sonde_presence==="Présente";
function champsSondes(){
  const out=[
    {id:"sonde_presence",label:"Résistance sonde — présence",type:"select",options:["Absente","Présente"],required:true},
    {id:"sonde_nombre",label:"Nombre de sonde",type:"number",required:false,note:"Une valeur de résistance est demandée par sonde (une seule si vide, "+NB_SONDES_MAX+" au plus)",condition:siSondePresente},
    {id:"sonde_valeur",label:"Résistance sonde — valeur",type:"mesure",unite:"Ω",required:true,groupe:"sonde_valeurs",condition:siSondePresente},
  ];
  for(let k=2;k<=NB_SONDES_MAX;k++)out.push({id:"sonde_n"+k,label:"Résistance sonde "+k+" — valeur",type:"mesure",unite:"Ω",required:true,groupe:"sonde_valeurs",condition:v=>siSondePresente(v)&&nombreSondes(v)>=k});
  return out;
}
const CHAMPS_INFOS_ELECTRIQUES=[
    {id:"couplage",label:"Couplage",type:"select",options:["Étoile","Triangle","Absent"],required:true},
    {id:"isol_masse",label:"Isol. masse",type:"ohm",required:true,groupe:"isol_masse_pair"},{id:"isol_masse_dar",label:"DAR masse",type:"number",unite:"DAR",required:false,groupe:"isol_masse_pair"},{id:"isol_uv",label:"Isol. U-V",type:"ohm",required:true,groupe:"isol_uv_pair"},{id:"isol_uv_dar",label:"DAR U-V",type:"number",unite:"DAR",required:false,groupe:"isol_uv_pair"},{id:"isol_vw",label:"Isol. V-W",type:"ohm",required:true,groupe:"isol_vw_pair"},{id:"isol_vw_dar",label:"DAR V-W",type:"number",unite:"DAR",required:false,groupe:"isol_vw_pair"},{id:"isol_wu",label:"Isol. W-U",type:"ohm",required:true,groupe:"isol_wu_pair"},{id:"isol_wu_dar",label:"DAR W-U",type:"number",unite:"DAR",required:false,groupe:"isol_wu_pair"},
    {id:"adx_resultat",label:"ADX mesure isol. — résultat",type:"select",options:["PASS","Douteux","Hors Tolérance","Non fait"],required:true,condition:v=>!v.sur_variateur},
    {id:"adx_valeur",label:"ADX mesure isol. — valeur",type:"ohm",required:true,condition:v=>!v.sur_variateur&&v.adx_resultat!=="Non fait"},
    {id:"adx_resultat_var",label:"ADX mesure isol. avec variateur 2800V — résultat",type:"select",options:["PASS","Douteux","Hors Tolérance","Non fait"],required:true,condition:{champ:"sur_variateur",valeur:"Oui"}},
    {id:"adx_valeur_var",label:"ADX mesure isol. avec variateur 2800V — valeur",type:"ohm",required:true,condition:[{champ:"sur_variateur",valeur:"Oui"},{champ:"adx_resultat_var",sauf:"Non fait"}]},
    {id:"adx_resultat_novar",label:"ADX mesure isol. sans variateur 2000V — résultat",type:"select",options:["PASS","Douteux","Hors Tolérance","Non fait"],required:true,condition:{champ:"sur_variateur",valeur:"Non"}},
    {id:"adx_valeur_novar",label:"ADX mesure isol. sans variateur 2000V — valeur",type:"ohm",required:true,condition:[{champ:"sur_variateur",valeur:"Non"},{champ:"adx_resultat_novar",sauf:"Non fait"}]},
    {id:"plaque_bornes_etat",label:"Plaque à bornes — état",type:"select",options:["OK","HS"],required:true},
    {id:"plaque_bornes_taille",label:"Plaque à bornes — taille",type:"text",required:true,condition:{champ:"plaque_bornes_etat",valeur:"HS"}},
    ...champsSondes(), // présence, nombre et valeurs des sondes

    {id:"tech_elec",label:"Technicien",type:"technicien",required:true},
    {id:"conclusion",label:"Conclusion",type:"text",required:true,dictee:true},
];
const CHAMPS_ROTATION_AVANT=[
    {id:"essai_vide_avant",label:"Essai à vide possible",type:"select",options:["Oui","Non"],required:true},
    {id:"essai_vide_avant_pourquoi",label:"Pourquoi essai à vide impossible",type:"text",required:true,dictee:true,condition:{champ:"essai_vide_avant",valeur:"Non"}},
    {id:"essai_vide_avant_etape_effectuee",label:"Étape effectuée suite à l'essai impossible",type:"text",required:true,dictee:true,condition:{champ:"essai_vide_avant",valeur:"Non"}},
    {id:"rotor_cc_realise",label:"Vérif rotor court-circuit — réalisée",type:"select",options:["Oui","Non"],required:true,condition:{champ:"essai_vide_avant",valeur:"Oui"}},
    {id:"rotor_cc_resultat",label:"Vérif rotor court-circuit — résultat",type:"select",options:["OK","HS"],required:true,condition:[{champ:"essai_vide_avant",valeur:"Oui"},{champ:"rotor_cc_realise",valeur:"Oui"}]},
    {id:"int_p1_avant",label:"Intensité Phase 1",type:"mesure",unite:"A",required:true,groupe:"int_avant",condition:{champ:"essai_vide_avant",valeur:"Oui"}},
    {id:"int_p2_avant",label:"Intensité Phase 2",type:"mesure",unite:"A",required:true,groupe:"int_avant",condition:{champ:"essai_vide_avant",valeur:"Oui"}},
    {id:"int_p3_avant",label:"Intensité Phase 3",type:"mesure",unite:"A",required:true,groupe:"int_avant",condition:{champ:"essai_vide_avant",valeur:"Oui"}},
    {id:"vib_av_mms_avant",label:"Vibration avant à 400V — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_avant",condition:{champ:"essai_vide_avant",valeur:"Oui"}},
    {id:"vib_av_ge_avant",label:"Vibration avant à 400V — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_avant",condition:{champ:"essai_vide_avant",valeur:"Oui"}},
    {id:"vib_ar_mms_avant",label:"Vibration arrière à 400V — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_arriere",condition:{champ:"essai_vide_avant",valeur:"Oui"}},
    {id:"vib_ar_ge_avant",label:"Vibration arrière à 400V — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_arriere",condition:{champ:"essai_vide_avant",valeur:"Oui"}},
    {id:"skf_av_rot",label:"Screen SKF avant rotation",type:"photo_skf",categorie:"Screen SKF avant au démontage",required:false,condition:{champ:"essai_vide_avant",valeur:"Oui"}},{id:"skf_ar_rot",label:"Screen SKF arrière rotation",type:"photo_skf",categorie:"Screen SKF arrière au démontage",required:false,condition:{champ:"essai_vide_avant",valeur:"Oui"}},
    {id:"int_560_p1_avant",label:"Intensité 560V — Ph.1",type:"mesure",unite:"A",required:false,groupe:"int560_avant",condition:{champ:"essai_vide_avant",valeur:"Oui"}},
    {id:"int_560_p2_avant",label:"Intensité 560V — Ph.2",type:"mesure",unite:"A",required:false,groupe:"int560_avant",condition:{champ:"essai_vide_avant",valeur:"Oui"}},
    {id:"int_560_p3_avant",label:"Intensité 560V — Ph.3",type:"mesure",unite:"A",required:false,groupe:"int560_avant",condition:{champ:"essai_vide_avant",valeur:"Oui"}},
    {id:"moteur_neuf",label:"Moteur neuf",type:"choix",options:CHOIX_OUI_NON_NS,required:true,condition:{champ:"essai_vide_avant",valeur:"Non"}},
    {id:"nettoyage_hp",label:"Nettoyage HP",type:"select",options:["Oui","Non"],required:true,groupe:"hp_etuvage"},
    {id:"etuvage_stator",label:"Étuvage du stator",type:"select",options:["Oui","Non"],required:true,groupe:"hp_etuvage"},
    {id:"isol_masse_hp",label:"Mesure isolement masse (suite HP)",type:"ohm",required:true,condition:{champ:"etuvage_stator",valeur:"Oui"}},
    {id:"isol_enroul_min",label:"Isolement enroulements — plus petite valeur",type:"ohm",required:true,groupe:"isol_enroul_pair",condition:{champ:"etuvage_stator",valeur:"Oui"}},{id:"isol_enroul_min_dar",label:"DAR enroulements",type:"number",unite:"DAR",required:false,groupe:"isol_enroul_pair",condition:{champ:"etuvage_stator",valeur:"Oui"}},
    {id:"tech_mesure_avant",label:"Qui a mesuré",type:"technicien",required:true},
];
const ETAPE_ELEC_2="Infos électriques (2e passage)";
const ETAPE_ROTATION_2="Information rotation avant démontage (2e passage)";
const CHAMPS_INFOS_ELECTRIQUES_2=suffixerChamps(
  CHAMPS_INFOS_ELECTRIQUES.filter(c=>!["couplage","plaque_bornes_etat","plaque_bornes_taille","sonde_presence","sonde_nombre"].includes(c.id)),
  "_2"
).map(c=>c.id==="sonde_valeur_2"?{...c,condition:{champ:"sonde_presence",valeur:"Présente"}}:c)
 .map(c=>c.id==="adx_valeur_2"?{...c,condition:v=>!v.sur_variateur&&v.adx_resultat_2!=="Non fait"}:c)
 .map(c=>{
   // le 2e passage ne repose pas la question « sur variateur » : ses conditions pointent vers la réponse de la 1re étape
   const vers1=cd=>cd.champ==="sur_variateur_2"?{...cd,champ:"sur_variateur"}:cd;
   if(Array.isArray(c.condition))return {...c,condition:c.condition.map(vers1)};
   if(c.condition&&typeof c.condition==="object")return {...c,condition:vers1(c.condition)};
   return c;
 });
const CHAMPS_ROTATION_AVANT_2=suffixerChamps(CHAMPS_ROTATION_AVANT.filter(c=>c.id!=="moteur_neuf"),"_2");
// moteur : le nettoyage HP et les mesures qui suivent ne restent dans l'étape de rotation que si l'essai à vide est impossible (ils précèdent alors le 2e passage) ; sinon ils sont dans le matériel au démontage
const IDS_HP_MOTEUR=["nettoyage_hp","etuvage_stator","isol_masse_hp","isol_enroul_min","isol_enroul_min_dar"];
const CHAMPS_ROTATION_AVANT_1=CHAMPS_ROTATION_AVANT.map(c=>IDS_HP_MOTEUR.includes(c.id)?{...c,condition:v=>v.essai_vide_avant==="Non"&&champVisible({condition:c.condition},v)}:c);
// Moteur neuf annoncé dès les infos électriques : un petit moteur qui ne marche plus est changé directement,
// la fiche ne continue qu'avec le contrôle qualité (rien à mesurer ni à démonter). Ne concerne que le moteur seul / "Autre matériel".
const CHAMP_MOTEUR_NEUF_DEBUT={id:"moteur_neuf_debut",label:"Moteur neuf",type:"choix",options:CHOIX_OUI_NON_NS,required:true,note:"« Oui » = moteur changé directement, il ne reste ensuite que le contrôle qualité"};
// Fiche Moteur seulement (pas la pompe ni le ventilateur) : si le moteur neuf est essayé, la fiche continue avec « Information des essais après remontage » (mêmes champs que d'habitude)
const CHAMPS_MOTEUR_NEUF_ESSAIS=[
  {...CHAMP_MOTEUR_NEUF_DEBUT,note:"« Oui » = moteur changé directement ; il ne reste ensuite que le contrôle qualité, sauf si on essaie le moteur neuf (question suivante)"},
  {id:"essais_moteur_neuf",label:"Essais du moteur neuf ?",type:"oui_non",required:true,condition:v=>v.moteur_neuf_debut==="Oui",note:"« Oui » : la fiche continue avec « Information des essais après remontage », puis le contrôle qualité"},
];
const masquerSiMoteurNeufDebut=c=>{
  if(c.id==="tech_elec")return c;
  const cond=c.condition;
  return {...c,condition:v=>v.moteur_neuf_debut!=="Oui"&&champVisible({condition:cond},v)};
};
function etapesMoteurPour(v){return [...etapesMoteurAvantQualite(v),ETAPE_QUALITE];} // « Contrôle qualité » (controleQualite.js) : dernière étape de toutes les fiches atelier
function etapesMoteurAvantQualite(v){
  if(v&&v.moteur_neuf_debut==="Oui")return v.essais_moteur_neuf==="Oui"?[ETAPES[0],ETAPES[1],ETAPES[4]]:[ETAPES[0],ETAPES[1]];
  if(v&&v.essai_vide_avant==="Non"&&(v.moteur_neuf==="Non"||v.moteur_neuf===NE_SAIT_PAS)){
    return [ETAPES[0],ETAPES[1],ETAPES[2],ETAPE_ELEC_2,ETAPE_ROTATION_2,ETAPES[3],ETAPES[4]];
  }
  return ETAPES;
}
const CHAMPS={
  "Entrée":[
    {id:"date_entree",label:"Date d'entrée",type:"date",required:true,groupe:"entree_de"},
    {id:"client",label:"Client",type:"client",required:true},
    {id:"depose_nos_soins",label:"Déposé par nos soins",type:"oui_non",required:true,groupe:"depose_pair"},
    {id:"depose_technicien",label:"Par qui",type:"technicien",required:true,groupe:"depose_pair",condition:{champ:"depose_nos_soins",valeur:"Oui"}},
    {id:"enleve_nos_soins",label:"Enlevé par nos soins",type:"oui_non",required:true,groupe:"enleve_pair"},
    {id:"enleve_technicien",label:"Par qui",type:"technicien",required:true,groupe:"enleve_pair",condition:{champ:"enleve_nos_soins",valeur:"Oui"}},
    {id:"sur_variateur",label:"Moteur sur variateur",type:"oui_non",required:true},
    {id:"lignage",label:"Lignage",type:"choix",options:["Non","Poulie","Accouplement"],required:true},
    {id:"de",label:"N° DE",type:"text",required:true,groupe:"entree_de"},
    ...champsDelai(),
    {id:"contact",label:"Contact (carnet d'adresses)",type:"contact",required:true,remplit:{telephone:"telephone",mail:"mail"}},
    {id:"mail",label:"Mail du client",type:"text",required:true,groupe:"mail_tel"},
    {id:"telephone",label:"Téléphone",type:"text",required:true,groupe:"mail_tel"},
    {id:"materiel_lieu",label:"Matériel / Identification lieux",type:"text",required:true},
    {id:"marque_moteur",label:"Marque moteur",type:"select",options:["WEG","ABB","Siemens","Leroy Sommer","Nidec","Autre"],required:true,autreTexte:true},
    {id:"puissance",label:"Puissance",type:"text",required:true,unite:"kW",unitesChoix:UNITES_PUISSANCE,groupe:"puiss_vit"},
    {id:"vitesse",label:"Vitesse",type:"select",options:["1000","1500","3000","Autre"],required:true,unite:"tr/mn",autreTexte:true,groupe:"puiss_vit"},
    {id:"type_moteur",label:"Type",type:"text",required:true,groupe:"type_serie_moteur"},
    {id:"numero_serie",label:"Numéro de série",type:"text",required:true,groupe:"type_serie_moteur"},
    {id:"fixation",label:"Fixation",type:"select",options:["B3 (pattes)","B5 (bride)","B14","Spécial"],required:true,autreTexte:true},
    {id:"tension",label:"Tension",type:"select",options:["230/400","400/690","Autre"],required:true,unite:"V",autreTexte:true},
    {id:"devis_necessaire",label:"Devis / bon de commande nécessaire avant remontage ?",type:"oui_non",required:true},
    {id:"rapport_client",label:"Rapport client demandé ?",type:"oui_non",required:true},
    {id:"tech_entree",label:"Technicien",type:"technicien",required:true},
    {id:"demande_client",label:"Demande client",type:"text",required:true,dictee:true},
    {id:"conseil_petit_moteur",type:"conseil",condition:v=>{const p=puissanceKw(v);return p!==null&&p<=PETIT_MOTEUR_KW;},texte:v=>"Petit moteur ("+Math.round(puissanceKw(v)*100)/100+" kW, donc "+PETIT_MOTEUR_KW+" kW ou moins) : si le moteur est « basique » (standard, sans particularité), pensez à proposer au client un moteur neuf plutôt que l'entretien."},
  ],
  "Infos électriques":[...CHAMPS_MOTEUR_NEUF_ESSAIS,...CHAMPS_INFOS_ELECTRIQUES.map(masquerSiMoteurNeufDebut)],
  "Information rotation avant démontage":CHAMPS_ROTATION_AVANT_1,
  [ETAPE_ELEC_2]:CHAMPS_INFOS_ELECTRIQUES_2,
  [ETAPE_ROTATION_2]:CHAMPS_ROTATION_AVANT_2,
  "Information matériel au démontage":[
    ...champsHpEtuvage("",v=>v.essai_vide_avant!=="Non"), // nettoyage HP, mesures, étuvage (etuvage.js) puis la question « Moteur neuf »
    {id:"moteur_neuf",label:"Moteur neuf",type:"choix",options:CHOIX_OUI_NON_NS,required:true,condition:v=>v.essai_vide_avant!=="Non"},
    ...champsAccouplementPoulie(), // accouplement et poulie : présence, type, dimensions, à changer ? ; au-dessus de « Présence d'un ventilateur » (demande du 29/10/2026)
    {id:"ventilateur_present",label:"Présence d'un ventilateur",type:"oui_non",required:true,condition:siAncien},
    {id:"etat_ventilateur",label:"État ventilateur",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,condition:v=>siAncien(v)&&v.ventilateur_present==="Oui",groupe:"ventilateur_pair"},
    {id:"taille_ventilateur",label:"Taille ventilateur",type:"text",required:false,condition:v=>siAncien(v)&&v.ventilateur_present==="Oui",groupe:"ventilateur_pair"},
    ...champsCirclips(),
    {id:"rondelle_presence",label:"Rondelle souplesse — présence",type:"select",options:["Oui","Non"],required:false,condition:siAncien},
    {id:"rondelle_avant",label:"Rondelle souplesse avant",type:"select",options:["Oui","Non"],required:false,condition:v=>siAncien(v)&&v.rondelle_presence==="Oui",groupe:"rondelle_pair"},
    {id:"rondelle_arriere",label:"Rondelle souplesse arrière",type:"select",options:["Oui","Non"],required:false,condition:v=>siAncien(v)&&v.rondelle_presence==="Oui",groupe:"rondelle_pair"},
    {id:"type_roulement_av",label:"Type roulement avant",type:"roulement",required:true,condition:siAncien},
    {id:"etat_roulement_av",label:"État roulement avant",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"roulement_av_pair",condition:siAncien},{id:"roulement_av_change",label:"Roulement avant changé",type:"oui_non",required:false,groupe:"roulement_av_pair",condition:siAncien},
    {id:"etat_flasque_av",label:"État visuel flasque avant",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_av_pair",condition:siAncien},
    {id:"etat_arbre_av",label:"État visuel arbre avant",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_av_pair",condition:siAncien},
    {id:"mesure_flasque_av",label:"Mesure flasque avant",type:"number",unite:"mm",required:true,groupe:"flasque_av",condition:siAncien},
    {id:"mesure_arbre_av",label:"Mesure arbre avant",type:"number",unite:"mm",required:true,groupe:"flasque_av",condition:siAncien},
    {id:"joint_av",label:"Joints avant",type:"joints",required:false,groupe:"joint_av",condition:siAncien},
    {id:"type_roulement_ar",label:"Type roulement arrière",type:"roulement",required:true,condition:siAncien},
    {id:"etat_roulement_ar",label:"État roulement arrière",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"roulement_ar_pair",condition:siAncien},{id:"roulement_ar_change",label:"Roulement arrière changé",type:"oui_non",required:false,groupe:"roulement_ar_pair",condition:siAncien},
    {id:"etat_flasque_ar",label:"État visuel flasque arrière",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_ar_pair",condition:siAncien},
    {id:"etat_arbre_ar",label:"État visuel arbre arrière",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_ar_pair",condition:siAncien},
    {id:"mesure_flasque_ar",label:"Mesure flasque arrière",type:"number",unite:"mm",required:true,groupe:"flasque_ar",condition:siAncien},
    {id:"mesure_arbre_ar",label:"Mesure arbre arrière",type:"number",unite:"mm",required:true,groupe:"flasque_ar",condition:siAncien},
    {id:"joint_ar",label:"Joints arrière",type:"joints",required:false,groupe:"joint_ar",condition:siAncien},
    {id:"peinture",label:"Peinture à faire",type:"oui_non",required:true,condition:siAncien},
    {id:"etat_bobinage",label:"État visuel bobinage",type:"select",options:["RAS","Cuit","Sale","Vieux","HS"],required:true,groupe:"bob_rotor",condition:siAncien},
    {id:"etat_rotor",label:"État visuel rotor",type:"select",options:["RAS","Bleui","HS","Autre"],required:false,autreTexte:true,groupe:"bob_rotor",condition:siAncien},
    {id:"skf_av_dem",label:"Screen SKF avant démontage",type:"photo_skf",categorie:"Screen SKF avant au démontage",required:false,condition:siAncien},{id:"skf_ar_dem",label:"Screen SKF arrière démontage",type:"photo_skf",categorie:"Screen SKF arrière au démontage",required:false,condition:siAncien},{id:"tech_demontage",label:"Qui a démonté",type:"technicien",required:true,condition:siAncien},
    {id:"marque_moteur_neuf",label:"Marque du moteur",type:"select",options:MARQUES_MOTEUR,required:false,autreTexte:true,condition:siNeuf,groupe:"neuf_marque_puiss"},
    {id:"puissance_moteur_neuf",label:"Puissance du moteur",type:"text",unite:"kW",unitesChoix:UNITES_PUISSANCE,required:false,condition:siNeuf,groupe:"neuf_marque_puiss"},
    {id:"vitesse_moteur_neuf",label:"Vitesse du moteur",type:"text",unite:"tr/mn",required:false,condition:siNeuf,groupe:"neuf_vit_type"},
    {id:"type_moteur_neuf",label:"Type du moteur",type:"text",required:false,condition:siNeuf,groupe:"neuf_vit_type"},
    {id:"numero_serie_moteur_neuf",label:"N° de série",type:"text",required:false,condition:siNeuf},
    {id:"travaux_conseille",label:"Travaux conseillé/à effectuer",type:"text",required:true,dictee:true},
  ],
  [ETAPE_SUIVI_DEVIS]:CHAMPS_SUIVI_DEVIS,
  "Information des essais après remontage":[
    {id:"tech_remontage",label:"Qui a remonté",type:"technicien",required:true},
    {id:"essai_vide_apres",label:"Essai à vide possible",type:"select",options:["Oui","Non"],required:true},
    {id:"essai_vide_apres_pourquoi",label:"Pourquoi essai à vide impossible",type:"text",required:true,dictee:true,condition:{champ:"essai_vide_apres",valeur:"Non"}},
    {id:"int_p1_apres",label:"Intensité Phase 1",type:"mesure",unite:"A",required:true,groupe:"int_apres"},
    {id:"int_p2_apres",label:"Intensité Phase 2",type:"mesure",unite:"A",required:true,groupe:"int_apres"},
    {id:"int_p3_apres",label:"Intensité Phase 3",type:"mesure",unite:"A",required:true,groupe:"int_apres"},
    {id:"int_560_p1_apres",label:"Intensité 560V — Ph.1",type:"mesure",unite:"A",required:false,groupe:"int560_apres"},
    {id:"int_560_p2_apres",label:"Intensité 560V — Ph.2",type:"mesure",unite:"A",required:false,groupe:"int560_apres"},
    {id:"int_560_p3_apres",label:"Intensité 560V — Ph.3",type:"mesure",unite:"A",required:false,groupe:"int560_apres"},
    {id:"vib_av_mms_apres",label:"Vibration avant — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_av_apres"},
    {id:"vib_av_ge_apres",label:"Vibration avant — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_av_apres"},
    {id:"vib_ar_mms_apres",label:"Vibration arrière — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_ar_apres"},
    {id:"vib_ar_ge_apres",label:"Vibration arrière — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_ar_apres"},
    {id:"skf_av_rem",label:"Screen SKF avant remontage",type:"photo_skf",categorie:"Screen SKF avant au remontage",required:false},{id:"skf_ar_rem",label:"Screen SKF arrière remontage",type:"photo_skf",categorie:"Screen SKF arrière au remontage",required:false},{id:"resserage_plaque",label:"Resserrage plaque à bornes",type:"text",required:false,dictee:true},{id:"tech_essai",label:"Qui a essayé",type:"technicien",required:true},
    {id:"travaux_effectue",label:"Travaux effectué",type:"text",required:true,dictee:true},
  ],
  [ETAPE_QUALITE]:champsQualite("Moteur"),
}

// Essais du moteur seul, sans la pompe ni le réducteur (demande du 27/10/2026) : une question à la fin de « Matériel au démontage moteur » ;
// avec « Oui », l'étape ci-dessous s'ajoute juste après, avant le démontage de la pompe ou du réducteur. Mêmes champs que l'étape d'essais du moteur
// (identifiants suffixés _ms ; les captures SKF ont leur propre catégorie pour ne pas se mélanger à celles de l'étape finale).
const ETAPE_ESSAIS_MOTEUR_SEUL="Essais après remontage moteur seul";
const CHAMPS_ESSAIS_MOTEUR_SEUL=suffixerChamps(CHAMPS["Information des essais après remontage"],"_ms").map(c=>c.type==="photo_skf"?{...c,categorie:c.categorie+" (moteur seul)"}:c);
function champEssaisMoteurSeul(sans,demontage){
  return {id:"essais_moteur_seul",label:"Essais moteur seul sans "+sans,type:"oui_non",required:true,note:"« Non » : rien ne change ; « Oui » : l'étape « "+ETAPE_ESSAIS_MOTEUR_SEUL+" » s'ajoute juste après, avant le démontage "+demontage};
}
function avecEssaisMoteurSeul(etapes,v){
  if(!v||v.essais_moteur_seul!=="Oui")return etapes;
  const i=etapes.indexOf("Matériel au démontage moteur");
  return i<0?etapes:[...etapes.slice(0,i+1),ETAPE_ESSAIS_MOTEUR_SEUL,...etapes.slice(i+1)];
}
const ETAPES_POMPE=["Entrée","Infos électriques","Rotation avant démontage moteur","Rotation avant démontage pompe","Matériel au démontage moteur","Mécanique pompe au démontage","Essais après remontage",ETAPE_QUALITE];

const GM_MOBILE_OPTIONS=["NTK","NTKG","NTL","NTLG","NTB","NTBG","Autre"];
const GM_FIXE_OPTIONS=["CNK","Autre"];

const CHAMPS_POMPE={
  "Entrée":[
    {id:"date_entree",label:"Date d'entrée",type:"date",required:true,groupe:"entree_de"},
    {id:"client",label:"Client",type:"client",required:true},
    {id:"depose_nos_soins",label:"Déposé par nos soins",type:"oui_non",required:true,groupe:"depose_pair"},
    {id:"depose_technicien",label:"Par qui",type:"technicien",required:true,groupe:"depose_pair",condition:{champ:"depose_nos_soins",valeur:"Oui"}},
    {id:"enleve_nos_soins",label:"Enlevé par nos soins",type:"oui_non",required:true,groupe:"enleve_pair"},
    {id:"enleve_technicien",label:"Par qui",type:"technicien",required:true,groupe:"enleve_pair",condition:{champ:"enleve_nos_soins",valeur:"Oui"}},
    {id:"sur_variateur",label:"Moteur sur variateur",type:"oui_non",required:true},
    {id:"lignage",label:"Lignage",type:"choix",options:["Non","Poulie","Accouplement"],required:true},
    {id:"de",label:"N° DE",type:"text",required:true,groupe:"entree_de"},
    ...champsDelai(),
    {id:"contact",label:"Contact (carnet d'adresses)",type:"contact",required:true,remplit:{telephone:"telephone",mail:"mail"}},
    {id:"mail",label:"Mail du client",type:"text",required:true,groupe:"mail_tel"},
    {id:"telephone",label:"Téléphone",type:"text",required:true,groupe:"mail_tel"},
    {id:"materiel_lieu",label:"Matériel / Identification lieux",type:"text",required:true},
    {id:"marque_moteur",label:"Marque moteur",type:"select",options:["WEG","ABB","Siemens","Leroy Sommer","Nidec","Autre"],required:true,autreTexte:true},
    {id:"puissance",label:"Puissance",type:"text",required:true,unite:"kW",unitesChoix:UNITES_PUISSANCE,groupe:"puiss_vit"},
    {id:"vitesse",label:"Vitesse",type:"select",options:["1000","1500","3000","Autre"],required:true,unite:"tr/mn",autreTexte:true,groupe:"puiss_vit"},
    {id:"type_moteur",label:"Type moteur",type:"text",required:true,groupe:"type_serie_moteur"},
    {id:"numero_serie",label:"Numéro de série moteur",type:"text",required:true,groupe:"type_serie_moteur"},
    {id:"fixation",label:"Fixation",type:"select",options:["B3 (pattes)","B5 (bride)","B14","Spécial"],required:true,autreTexte:true},
    {id:"marque_pompe",label:"Marque pompe",type:"select",options:["Grundfos","KSB","LOWARA","WILO","XYLEM","FYGT","SALMSON","SIHI","SEEPEX","Autre"],required:false,autreTexte:true},
    {id:"famille_pompe",label:"Type de pompe",type:"select",options:["DIP","Autre"],required:true,autreTexte:true,note:"choisit le modèle de rapport client"},
    {id:"modele_pompe",label:"Modèle / Référence pompe",type:"text",required:false,groupe:"pompe_modele_serie"},
    {id:"numero_serie_pompe",label:"Numéro de série pompe",type:"text",required:false,groupe:"pompe_modele_serie"},
    {id:"debit_nominal",label:"Débit nominal",type:"text",required:false,groupe:"debit_pression"},
    {id:"pression_nominale",label:"Pression nominale",type:"text",required:false,groupe:"debit_pression"},
    {id:"type_fluide",label:"Type de fluide pompé",type:"text",required:false,groupe:"fluide_temp"},
    {id:"temperature_fluide",label:"Température fluide",type:"number",required:false,unite:"°C",groupe:"fluide_temp"},
    {id:"tension",label:"Tension",type:"select",options:["230/400","400/690","Autre"],required:true,unite:"V",autreTexte:true},
    {id:"devis_necessaire",label:"Devis / bon de commande nécessaire avant remontage ?",type:"oui_non",required:true},
    {id:"rapport_client",label:"Rapport client demandé ?",type:"oui_non",required:true},
    {id:"tech_entree",label:"Technicien",type:"technicien",required:true},
    {id:"demande_client",label:"Demande client",type:"text",required:true,dictee:true},
  ],
  "Infos électriques":[
    {id:"sur_variateur",label:"Sur variateur",type:"oui_non",required:true,condition:v=>!v.sur_variateur},
    {id:"couplage",label:"Couplage",type:"select",options:["Étoile","Triangle","Absent"],required:true},
    {id:"isol_masse",label:"Isol. masse",type:"ohm",required:true,groupe:"isol_masse_pair"},{id:"isol_masse_dar",label:"DAR masse",type:"number",unite:"DAR",required:false,groupe:"isol_masse_pair"},{id:"isol_uv",label:"Isol. U-V",type:"ohm",required:true,groupe:"isol_uv_pair"},{id:"isol_uv_dar",label:"DAR U-V",type:"number",unite:"DAR",required:false,groupe:"isol_uv_pair"},{id:"isol_vw",label:"Isol. V-W",type:"ohm",required:true,groupe:"isol_vw_pair"},{id:"isol_vw_dar",label:"DAR V-W",type:"number",unite:"DAR",required:false,groupe:"isol_vw_pair"},{id:"isol_wu",label:"Isol. W-U",type:"ohm",required:true,groupe:"isol_wu_pair"},{id:"isol_wu_dar",label:"DAR W-U",type:"number",unite:"DAR",required:false,groupe:"isol_wu_pair"},
    {id:"adx_resultat_var",label:"ADX mesure isol. avec variateur 2800V — résultat",type:"select",options:["PASS","Douteux","Hors Tolérance","Non fait"],required:true,condition:{champ:"sur_variateur",valeur:"Oui"}},
    {id:"adx_valeur_var",label:"ADX mesure isol. avec variateur 2800V — valeur",type:"ohm",required:true,condition:[{champ:"sur_variateur",valeur:"Oui"},{champ:"adx_resultat_var",sauf:"Non fait"}]},
    {id:"adx_resultat_novar",label:"ADX mesure isol. sans variateur 2000V — résultat",type:"select",options:["PASS","Douteux","Hors Tolérance","Non fait"],required:true,condition:{champ:"sur_variateur",valeur:"Non"}},
    {id:"adx_valeur_novar",label:"ADX mesure isol. sans variateur 2000V — valeur",type:"ohm",required:true,condition:[{champ:"sur_variateur",valeur:"Non"},{champ:"adx_resultat_novar",sauf:"Non fait"}]},
    {id:"plaque_bornes_etat",label:"Plaque à bornes — état",type:"select",options:["OK","HS"],required:true},
    {id:"plaque_bornes_taille",label:"Plaque à bornes — taille",type:"text",required:true,condition:{champ:"plaque_bornes_etat",valeur:"HS"}},
    ...champsSondes(), // présence, nombre et valeurs des sondes

    {id:"tech_elec",label:"Technicien",type:"technicien",required:true},
    {id:"conclusion",label:"Conclusion",type:"text",required:true,dictee:true},
  ],
  "Rotation avant démontage moteur":[
    {id:"essai_vide_avant_m",label:"Essai à vide possible",type:"select",options:["Oui","Non"],required:true},
    {id:"essai_vide_avant_m_pourquoi",label:"Pourquoi essai à vide impossible",type:"text",required:true,dictee:true,condition:{champ:"essai_vide_avant_m",valeur:"Non"}},
    {id:"rotor_cc_realise_m",label:"Vérif rotor court-circuit — réalisée",type:"select",options:["Oui","Non"],required:true},
    {id:"rotor_cc_resultat_m",label:"Vérif rotor court-circuit — résultat",type:"select",options:["OK","HS"],required:true,condition:{champ:"rotor_cc_realise_m",valeur:"Oui"}},
    {id:"int_p1_avant_m",label:"Intensité Phase 1",type:"mesure",unite:"A",required:true,groupe:"int_avant_m"},
    {id:"int_p2_avant_m",label:"Intensité Phase 2",type:"mesure",unite:"A",required:true,groupe:"int_avant_m"},
    {id:"int_p3_avant_m",label:"Intensité Phase 3",type:"mesure",unite:"A",required:true,groupe:"int_avant_m"},
    {id:"vib_av_mms_avant_m",label:"Vibration avant à 400V — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_avant_m"},
    {id:"vib_av_ge_avant_m",label:"Vibration avant à 400V — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_avant_m"},
    {id:"vib_ar_mms_avant_m",label:"Vibration arrière à 400V — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_arriere_m"},
    {id:"vib_ar_ge_avant_m",label:"Vibration arrière à 400V — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_arriere_m"},
    {id:"skf_av_rot_m",label:"Screen SKF avant rotation",type:"photo_skf",categorie:"Screen SKF avant au démontage",required:false},{id:"skf_ar_rot_m",label:"Screen SKF arrière rotation",type:"photo_skf",categorie:"Screen SKF arrière au démontage",required:false},
    {id:"int_560_p1_avant_m",label:"Intensité 560V — Ph.1",type:"mesure",unite:"A",required:false,groupe:"int560_avant_m"},
    {id:"int_560_p2_avant_m",label:"Intensité 560V — Ph.2",type:"mesure",unite:"A",required:false,groupe:"int560_avant_m"},
    {id:"int_560_p3_avant_m",label:"Intensité 560V — Ph.3",type:"mesure",unite:"A",required:false,groupe:"int560_avant_m"},
    {id:"tech_mesure_avant_m",label:"Qui a mesuré",type:"technicien",required:true},
  ],
  "Rotation avant démontage pompe":[
    {id:"essai_vide_avant_p",label:"Essai à vide possible",type:"select",options:["Oui","Non"],required:true},
    {id:"essai_vide_avant_p_pourquoi",label:"Pourquoi essai à vide impossible",type:"text",required:true,dictee:true,condition:{champ:"essai_vide_avant_p",valeur:"Non"}},
    {id:"int_p1_avant_p",label:"Intensité Phase 1",type:"mesure",unite:"A",required:true,groupe:"int_avant_p"},
    {id:"int_p2_avant_p",label:"Intensité Phase 2",type:"mesure",unite:"A",required:false,groupe:"int_avant_p"},
    {id:"int_p3_avant_p",label:"Intensité Phase 3",type:"mesure",unite:"A",required:false,groupe:"int_avant_p"},
    {id:"int_560_p1_avant_p",label:"Intensité 560V — Ph.1",type:"mesure",unite:"A",required:false,groupe:"int560_avant_p"},
    {id:"int_560_p2_avant_p",label:"Intensité 560V — Ph.2",type:"mesure",unite:"A",required:false,groupe:"int560_avant_p"},
    {id:"int_560_p3_avant_p",label:"Intensité 560V — Ph.3",type:"mesure",unite:"A",required:false,groupe:"int560_avant_p"},
    ...champsVibrationsOrgane("p","pompe","de la pompe"), // vibrations de la pompe : Oui / Non puis les mêmes mesures que le moteur
    {id:"pression_essai_avant",label:"Essai en eau / air",type:"select",options:["Eau","Air"],required:true},
    {id:"pression_nom_max",label:"Pression nominale max",type:"mesure",unite:"bar",required:true,groupe:"pression_pompe_pair"},
    {id:"pression_courbe_0",label:"Pression max débit nul",type:"mesure",unite:"bar",required:true,groupe:"pression_pompe_pair"},
    {id:"pression_ville",label:"Pression de ville",type:"mesure",unite:"bar",required:true,groupe:"delta_p"},
    {id:"pression_pompe",label:"Pression de pompe",type:"mesure",unite:"bar",required:true,groupe:"delta_p"},
    {id:"delta_p_result",label:"Delta P (calculé auto)",type:"calcul",required:false,calcul:"pression_pompe-pression_ville",unite:"bar",groupe:"delta_p_pair"},
    {id:"delta_p_etat",label:"Delta P — état",type:"select",options:["OK","HS"],required:true,groupe:"delta_p_pair"},
    {id:"tech_mesure_avant_p",label:"Qui a mesuré",type:"technicien",required:true},
  ],
  "Matériel au démontage moteur":[
    ...champsHpEtuvage("_m"), // nettoyage HP, mesures, étuvage (etuvage.js) puis la question « Moteur neuf »
    {id:"moteur_neuf",label:"Moteur neuf",type:"choix",options:CHOIX_OUI_NON_NS,required:true},
    ...champsAccouplementPoulie(), // accouplement et poulie : présence, type, dimensions, à changer ? ; au-dessus de « Présence d'un ventilateur » (demande du 29/10/2026)
    {id:"ventilateur_present",label:"Présence d\'un ventilateur",type:"oui_non",required:true,condition:siAncien},
    {id:"etat_ventilateur",label:"État ventilateur",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,condition:v=>siAncien(v)&&v.ventilateur_present==="Oui",groupe:"ventilateur_pair"},
    {id:"taille_ventilateur",label:"Taille ventilateur",type:"text",required:false,condition:v=>siAncien(v)&&v.ventilateur_present==="Oui",groupe:"ventilateur_pair"},
    ...champsCirclips(),
    {id:"rondelle_presence",label:"Rondelle souplesse — présence",type:"select",options:["Oui","Non"],required:false,condition:siAncien},
    {id:"rondelle_avant",label:"Rondelle souplesse avant",type:"select",options:["Oui","Non"],required:false,condition:v=>siAncien(v)&&v.rondelle_presence==="Oui",groupe:"rondelle_pair"},
    {id:"rondelle_arriere",label:"Rondelle souplesse arrière",type:"select",options:["Oui","Non"],required:false,condition:v=>siAncien(v)&&v.rondelle_presence==="Oui",groupe:"rondelle_pair"},
    {id:"type_roulement_av",label:"Type roulement avant",type:"roulement",required:true,condition:siAncien},
    {id:"etat_roulement_av",label:"État roulement avant",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"roulement_av_pair",condition:siAncien},{id:"roulement_av_change",label:"Roulement avant changé",type:"oui_non",required:false,groupe:"roulement_av_pair",condition:siAncien},
    {id:"etat_flasque_av",label:"État visuel flasque avant",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_av_pair",condition:siAncien},
    {id:"etat_arbre_av",label:"État visuel arbre avant",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_av_pair",condition:siAncien},
    {id:"mesure_flasque_av",label:"Mesure flasque avant",type:"number",unite:"mm",required:true,groupe:"flasque_av",condition:siAncien},
    {id:"mesure_arbre_av",label:"Mesure arbre avant",type:"number",unite:"mm",required:true,groupe:"flasque_av",condition:siAncien},
    {id:"joint_av",label:"Joints avant",type:"joints",required:false,groupe:"joint_av",condition:siAncien},
    {id:"type_roulement_ar",label:"Type roulement arrière",type:"roulement",required:true,condition:siAncien},
    {id:"etat_roulement_ar",label:"État roulement arrière",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"roulement_ar_pair",condition:siAncien},{id:"roulement_ar_change",label:"Roulement arrière changé",type:"oui_non",required:false,groupe:"roulement_ar_pair",condition:siAncien},
    {id:"etat_flasque_ar",label:"État visuel flasque arrière",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_ar_pair",condition:siAncien},
    {id:"etat_arbre_ar",label:"État visuel arbre arrière",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_ar_pair",condition:siAncien},
    {id:"mesure_flasque_ar",label:"Mesure flasque arrière",type:"number",unite:"mm",required:true,groupe:"flasque_ar",condition:siAncien},
    {id:"mesure_arbre_ar",label:"Mesure arbre arrière",type:"number",unite:"mm",required:true,groupe:"flasque_ar",condition:siAncien},
    {id:"joint_ar",label:"Joints arrière",type:"joints",required:false,groupe:"joint_ar",condition:siAncien},
    {id:"peinture",label:"Peinture à faire",type:"oui_non",required:true,condition:siAncien},
    {id:"etat_bobinage",label:"État visuel bobinage",type:"select",options:["RAS","Cuit","Sale","Vieux","HS"],required:true,groupe:"bob_rotor",condition:siAncien},
    {id:"etat_rotor",label:"État visuel rotor",type:"select",options:["RAS","Bleui","HS","Autre"],required:false,autreTexte:true,groupe:"bob_rotor",condition:siAncien},
    {id:"tech_demontage_m",label:"Qui a démonté",type:"technicien",required:true,condition:siAncien},
    {id:"marque_moteur_neuf",label:"Marque du moteur",type:"select",options:MARQUES_MOTEUR,required:false,autreTexte:true,condition:siNeuf,groupe:"neuf_marque_puiss"},
    {id:"puissance_moteur_neuf",label:"Puissance du moteur",type:"text",unite:"kW",unitesChoix:UNITES_PUISSANCE,required:false,condition:siNeuf,groupe:"neuf_marque_puiss"},
    {id:"vitesse_moteur_neuf",label:"Vitesse du moteur",type:"text",unite:"tr/mn",required:false,condition:siNeuf,groupe:"neuf_vit_type"},
    {id:"type_moteur_neuf",label:"Type du moteur",type:"text",required:false,condition:siNeuf,groupe:"neuf_vit_type"},
    {id:"numero_serie_moteur_neuf",label:"N° de série",type:"text",required:false,condition:siNeuf},
    champEssaisMoteurSeul("la pompe","de la pompe"),
  ],
  [ETAPE_ESSAIS_MOTEUR_SEUL]:CHAMPS_ESSAIS_MOTEUR_SEUL,
  "Mécanique pompe au démontage":[
    {id:"pompe_neuve",label:"Pompe neuve",type:"oui_non",required:true},
    {id:"diametre_nez_roue",label:"Diamètre nez de roue",type:"mesure",unite:"mm",required:true,groupe:"dim_roue"},
    {id:"diametre_volute",label:"Diamètre volute intérieur",type:"mesure",unite:"mm",required:true,groupe:"dim_roue"},
    {id:"etat_jc",label:"État du joint de corps",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,condition:siPompeAncienne},
    {id:"matiere_taille_jc",label:"Matière et taille du joint de corps",type:"text",required:true,condition:siPompeAncienne},
    {id:"remplacement_jc",label:"Remplacement du joint de corps",type:"oui_non",required:true,condition:siPompeAncienne},
    {id:"garniture_presente",label:"Garniture mécanique présente ?",type:"oui_non",required:true,condition:siGarnitureDemandee,note:"Une pompe autre que DIP n'a pas forcément de garniture mécanique : « Non » = rien à saisir pour les garnitures"},
    {id:"type_gm_fixe",label:"Type GM fixe",type:"garniture_fixe",required:true,groupe:"gm_fixe_type_diam",condition:siGarniture},
    {id:"diametre_gm_fixe",label:"Diamètre arbre GM fixe",type:"number",unite:"mm",required:true,groupe:"gm_fixe_type_diam",condition:siGarniture},
    {id:"etat_gm_fixe",label:"État GM fixe",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"gm_fixe_etat_diam",condition:siGarniture},
    {id:"diametre_portee_fixe",label:"Diamètre de la portée GM fixe",type:"mesure",unite:"mm",required:true,groupe:"gm_fixe_etat_diam",condition:siGarniture},
    {id:"type_gm_mobile",label:"Type GM mobile",type:"garniture_mobile",required:true,groupe:"gm_mobile_type_diam",condition:siGarniture},
    {id:"diametre_gm_mobile",label:"Diamètre arbre GM mobile",type:"number",unite:"mm",required:true,groupe:"gm_mobile_type_diam",condition:siGarniture},
    {id:"etat_gm_mobile",label:"État GM mobile",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,condition:siGarniture},
    {id:"roulement_av_p_present",label:"Roulement avant pompe",type:"oui_non",required:true,condition:siPompeAncienne},
    {id:"type_roulement_av_p",label:"Type roulement avant pompe",type:"roulement",required:true,condition:siRoulementAvP},
    {id:"etat_roulement_av_p",label:"État roulement avant pompe",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"roulement_av_p_pair",condition:siRoulementAvP},{id:"roulement_av_p_change",label:"Roulement avant pompe changé",type:"oui_non",required:false,groupe:"roulement_av_p_pair",condition:siRoulementAvP},
    {id:"etat_flasque_av_p",label:"État visuel flasque avant pompe",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_av_p_pair",condition:siPompeAncienne},
    {id:"etat_arbre_av_p",label:"État visuel arbre avant pompe",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_av_p_pair",condition:siPompeAncienne},
    {id:"joint_av_p",label:"Joints avant pompe",type:"joints",required:false,groupe:"joint_av_p",condition:siPompeAncienne},
    {id:"roulement_ar_p_present",label:"Roulement arrière pompe",type:"oui_non",required:true,condition:siPompeAncienne},
    {id:"type_roulement_ar_p",label:"Type roulement arrière pompe",type:"roulement",required:true,condition:siRoulementArP},
    {id:"etat_roulement_ar_p",label:"État roulement arrière pompe",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"roulement_ar_p_pair",condition:siRoulementArP},{id:"roulement_ar_p_change",label:"Roulement arrière pompe changé",type:"oui_non",required:false,groupe:"roulement_ar_p_pair",condition:siRoulementArP},
    {id:"etat_flasque_ar_p",label:"État visuel flasque arrière pompe",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_ar_p_pair",condition:siPompeAncienne},
    {id:"etat_arbre_ar_p",label:"État visuel arbre arrière pompe",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_ar_p_pair",condition:siPompeAncienne},
    {id:"joint_ar_p",label:"Joints arrière pompe",type:"joints",required:false,groupe:"joint_ar_p",condition:siPompeAncienne},
    {id:"tech_demontage_p",label:"Qui a démonté la pompe",type:"technicien",required:true,condition:siPompeAncienne},
    {id:"marque_pompe_neuve",label:"Marque de pompe",type:"select",options:MARQUES_POMPE,required:false,autreTexte:true,condition:siPompeNeuve,groupe:"pneuve_marque_puiss"},
    {id:"puissance_pompe_neuve",label:"Puissance",type:"text",unite:"kW",unitesChoix:UNITES_PUISSANCE,required:false,condition:siPompeNeuve,groupe:"pneuve_marque_puiss"},
    {id:"numero_serie_pompe_neuve",label:"N° de série",type:"text",required:false,condition:siPompeNeuve,groupe:"pneuve_serie_type"},
    {id:"type_pompe_neuve",label:"Type de pompe",type:"text",required:false,condition:siPompeNeuve,groupe:"pneuve_serie_type"},
    {id:"travaux_conseille",label:"Travaux conseillé/à effectuer",type:"text",required:true,dictee:true},
  ],
  [ETAPE_SUIVI_DEVIS]:CHAMPS_SUIVI_DEVIS,
  "Essais après remontage":[
    {id:"tech_remontage",label:"Qui a remonté",type:"technicien",required:true},
    {id:"essai_vide_apres",label:"Essai à vide possible",type:"select",options:["Oui","Non"],required:true},
    {id:"essai_vide_apres_pourquoi",label:"Pourquoi essai à vide impossible",type:"text",required:true,dictee:true,condition:{champ:"essai_vide_apres",valeur:"Non"}},
    {id:"int_p1_apres",label:"Intensité Phase 1",type:"mesure",unite:"A",required:true,groupe:"int_apres"},
    {id:"int_p2_apres",label:"Intensité Phase 2",type:"mesure",unite:"A",required:true,groupe:"int_apres"},
    {id:"int_p3_apres",label:"Intensité Phase 3",type:"mesure",unite:"A",required:true,groupe:"int_apres"},
    {id:"int_560_p1_apres",label:"Intensité 560V — Ph.1",type:"mesure",unite:"A",required:false,groupe:"int560_apres"},
    {id:"int_560_p2_apres",label:"Intensité 560V — Ph.2",type:"mesure",unite:"A",required:false,groupe:"int560_apres"},
    {id:"int_560_p3_apres",label:"Intensité 560V — Ph.3",type:"mesure",unite:"A",required:false,groupe:"int560_apres"},
    {id:"vib_av_mms_apres",label:"Vibration avant — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_av_apres"},
    {id:"vib_av_ge_apres",label:"Vibration avant — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_av_apres"},
    {id:"vib_ar_mms_apres",label:"Vibration arrière — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_ar_apres"},
    {id:"vib_ar_ge_apres",label:"Vibration arrière — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_ar_apres"},
    {id:"skf_av_rem",label:"Screen SKF avant remontage",type:"photo_skf",categorie:"Screen SKF avant au remontage",required:false},{id:"skf_ar_rem",label:"Screen SKF arrière remontage",type:"photo_skf",categorie:"Screen SKF arrière au remontage",required:false},{id:"resserage_plaque",label:"Resserrage plaque à bornes",type:"text",required:false,dictee:true},{id:"tech_essai",label:"Qui a essayé",type:"technicien",required:true},
    {id:"pression_essai_apres",label:"Essai en eau / air",type:"select",options:["Eau","Air"],required:true},
    {id:"pression_nom_max_apres",label:"Pression nominale maximum",type:"mesure",unite:"bar",required:true,groupe:"pression_pompe_apres_pair"},
    {id:"pression_courbe_0_apres",label:"Pression max courbe à débit nul (0 m³/h)",type:"mesure",unite:"bar",required:true,groupe:"pression_pompe_apres_pair"},
    {id:"pression_ville_apres",label:"Pression de ville",type:"mesure",unite:"bar",required:true,groupe:"delta_p_apres"},
    {id:"pression_pompe_apres",label:"Pression de pompe",type:"mesure",unite:"bar",required:true,groupe:"delta_p_apres"},
    {id:"delta_p_result_apres",label:"Delta P (calculé auto)",type:"calcul",required:false,calcul:"pression_pompe_apres-pression_ville_apres",unite:"bar",groupe:"delta_p_apres_pair"},
    {id:"delta_p_etat_apres",label:"Delta P — état",type:"select",options:["OK","HS"],required:true,groupe:"delta_p_apres_pair"},
    {id:"diametre_nez_roue_apres",label:"Diamètre nez de roue",type:"mesure",unite:"mm",required:true,groupe:"dim_roue_apres"},
    {id:"diametre_volute_apres",label:"Diamètre volute intérieur",type:"mesure",unite:"mm",required:true,groupe:"dim_roue_apres"},
    {id:"vib_p_av_mms_apres",label:"Vibration avant — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_p_avant_apres"},
    {id:"vib_p_av_ge_apres",label:"Vibration avant — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_p_avant_apres"},
    {id:"vib_p_ar_mms_apres",label:"Vibration arrière — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_p_arriere_apres"},
    {id:"vib_p_ar_ge_apres",label:"Vibration arrière — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_p_arriere_apres"},
    {id:"travaux_effectue",label:"Travaux effectué",type:"text",required:true,dictee:true},
  ],
  [ETAPE_QUALITE]:champsQualite("Pompe"),
};;

const ETAPES_REDUCTEUR=["Entrée","Infos électriques","Rotation avant démontage moteur","Rotation avant démontage réducteur","Matériel au démontage moteur","Mécanique réducteur au démontage","Essais après remontage",ETAPE_QUALITE];

const CHAMPS_REDUCTEUR={
  "Entrée":[
    {id:"date_entree",label:"Date d'entrée",type:"date",required:true,groupe:"entree_de"},
    {id:"client",label:"Client",type:"client",required:true},
    {id:"depose_nos_soins",label:"Déposé par nos soins",type:"oui_non",required:true,groupe:"depose_pair"},
    {id:"depose_technicien",label:"Par qui",type:"technicien",required:true,groupe:"depose_pair",condition:{champ:"depose_nos_soins",valeur:"Oui"}},
    {id:"enleve_nos_soins",label:"Enlevé par nos soins",type:"oui_non",required:true,groupe:"enleve_pair"},
    {id:"enleve_technicien",label:"Par qui",type:"technicien",required:true,groupe:"enleve_pair",condition:{champ:"enleve_nos_soins",valeur:"Oui"}},
    {id:"sur_variateur",label:"Moteur sur variateur",type:"oui_non",required:true},
    {id:"lignage",label:"Lignage",type:"choix",options:["Non","Poulie","Accouplement"],required:true},
    {id:"de",label:"N° DE",type:"text",required:true,groupe:"entree_de"},
    ...champsDelai(),
    {id:"contact",label:"Contact (carnet d'adresses)",type:"contact",required:true,remplit:{telephone:"telephone",mail:"mail"}},
    {id:"mail",label:"Mail du client",type:"text",required:true,groupe:"mail_tel"},
    {id:"telephone",label:"Téléphone",type:"text",required:true,groupe:"mail_tel"},
    {id:"materiel_lieu",label:"Matériel / Identification lieux",type:"text",required:true},
    {id:"marque_moteur",label:"Marque moteur",type:"select",options:["WEG","ABB","Siemens","Leroy Sommer","Nidec","Autre"],required:true,autreTexte:true},
    {id:"puissance",label:"Puissance",type:"text",required:true,unite:"kW",unitesChoix:UNITES_PUISSANCE,groupe:"puiss_vit"},
    {id:"vitesse",label:"Vitesse",type:"select",options:["1000","1500","3000","Autre"],required:true,unite:"tr/mn",autreTexte:true,groupe:"puiss_vit"},
    {id:"type_moteur",label:"Type moteur",type:"text",required:true,groupe:"type_serie_moteur"},
    {id:"numero_serie",label:"Numéro de série moteur",type:"text",required:true,groupe:"type_serie_moteur"},
    {id:"fixation",label:"Fixation",type:"select",options:["B3 (pattes)","B5 (bride)","B14","Spécial"],required:true,autreTexte:true},
    {id:"marque_reducteur",label:"Marque réducteur",type:"select",options:MARQUES_REDUCTEUR,required:false,autreTexte:true},
    {id:"numero_serie_reducteur",label:"N° de série réducteur",type:"text",required:false,groupe:"reducteur_serie_modele"},
    {id:"modele_reducteur",label:"Modèle / Référence réducteur",type:"text",required:false,groupe:"reducteur_serie_modele"},
    {id:"type_reducteur",label:"Type de réducteur",type:"select",options:["À arbres parallèles","Coaxial","Roue et vis","À couple conique","Autre"],required:false,autreTexte:true,groupe:"reducteur_type_vitesse"},
    {id:"vitesse_sortie",label:"Vitesse de sortie",type:"text",unite:"tr/mn",required:false,orRequiredWith:"rapport_reduction",orRequiredLabel:"Rapport de réduction",groupe:"reducteur_type_vitesse"},
    {id:"rapport_reduction",label:"Rapport de réduction",type:"text",required:false,orRequiredWith:"vitesse_sortie",orRequiredLabel:"Vitesse de sortie"},
    {id:"tension",label:"Tension",type:"select",options:["230/400","400/690","Autre"],required:true,unite:"V",autreTexte:true},
    {id:"devis_necessaire",label:"Devis / bon de commande nécessaire avant remontage ?",type:"oui_non",required:true},
    {id:"rapport_client",label:"Rapport client demandé ?",type:"oui_non",required:true},
    {id:"tech_entree",label:"Technicien",type:"technicien",required:true},
    {id:"demande_client",label:"Demande client",type:"text",required:true,dictee:true},
  ],
  "Infos électriques":[
    {id:"sur_variateur",label:"Sur variateur",type:"oui_non",required:true,condition:v=>!v.sur_variateur},
    {id:"couplage",label:"Couplage",type:"select",options:["Étoile","Triangle","Absent"],required:true},
    {id:"isol_masse",label:"Isol. masse",type:"ohm",required:true,groupe:"isol_masse_pair"},{id:"isol_masse_dar",label:"DAR masse",type:"number",unite:"DAR",required:false,groupe:"isol_masse_pair"},{id:"isol_uv",label:"Isol. U-V",type:"ohm",required:true,groupe:"isol_uv_pair"},{id:"isol_uv_dar",label:"DAR U-V",type:"number",unite:"DAR",required:false,groupe:"isol_uv_pair"},{id:"isol_vw",label:"Isol. V-W",type:"ohm",required:true,groupe:"isol_vw_pair"},{id:"isol_vw_dar",label:"DAR V-W",type:"number",unite:"DAR",required:false,groupe:"isol_vw_pair"},{id:"isol_wu",label:"Isol. W-U",type:"ohm",required:true,groupe:"isol_wu_pair"},{id:"isol_wu_dar",label:"DAR W-U",type:"number",unite:"DAR",required:false,groupe:"isol_wu_pair"},
    {id:"adx_resultat_var",label:"ADX mesure isol. avec variateur 2800V — résultat",type:"select",options:["PASS","Douteux","Hors Tolérance","Non fait"],required:true,condition:{champ:"sur_variateur",valeur:"Oui"}},
    {id:"adx_valeur_var",label:"ADX mesure isol. avec variateur 2800V — valeur",type:"ohm",required:true,condition:[{champ:"sur_variateur",valeur:"Oui"},{champ:"adx_resultat_var",sauf:"Non fait"}]},
    {id:"adx_resultat_novar",label:"ADX mesure isol. sans variateur 2000V — résultat",type:"select",options:["PASS","Douteux","Hors Tolérance","Non fait"],required:true,condition:{champ:"sur_variateur",valeur:"Non"}},
    {id:"adx_valeur_novar",label:"ADX mesure isol. sans variateur 2000V — valeur",type:"ohm",required:true,condition:[{champ:"sur_variateur",valeur:"Non"},{champ:"adx_resultat_novar",sauf:"Non fait"}]},
    {id:"plaque_bornes_etat",label:"Plaque à bornes — état",type:"select",options:["OK","HS"],required:true},
    {id:"plaque_bornes_taille",label:"Plaque à bornes — taille",type:"text",required:true,condition:{champ:"plaque_bornes_etat",valeur:"HS"}},
    ...champsSondes(), // présence, nombre et valeurs des sondes

    {id:"tech_elec",label:"Technicien",type:"technicien",required:true},
    {id:"conclusion",label:"Conclusion",type:"text",required:true,dictee:true},
  ],
  "Rotation avant démontage moteur":[
    {id:"essai_vide_avant_m",label:"Essai à vide possible",type:"select",options:["Oui","Non"],required:true},
    {id:"essai_vide_avant_m_pourquoi",label:"Pourquoi essai à vide impossible",type:"text",required:true,dictee:true,condition:{champ:"essai_vide_avant_m",valeur:"Non"}},
    {id:"rotor_cc_realise_m",label:"Vérif rotor court-circuit — réalisée",type:"select",options:["Oui","Non"],required:true},
    {id:"rotor_cc_resultat_m",label:"Vérif rotor court-circuit — résultat",type:"select",options:["OK","HS"],required:true,condition:{champ:"rotor_cc_realise_m",valeur:"Oui"}},
    {id:"int_p1_avant_m",label:"Intensité Phase 1",type:"mesure",unite:"A",required:true,groupe:"int_avant_m"},
    {id:"int_p2_avant_m",label:"Intensité Phase 2",type:"mesure",unite:"A",required:true,groupe:"int_avant_m"},
    {id:"int_p3_avant_m",label:"Intensité Phase 3",type:"mesure",unite:"A",required:true,groupe:"int_avant_m"},
    {id:"vib_av_mms_avant_m",label:"Vibration avant à 400V — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_avant_m"},
    {id:"vib_av_ge_avant_m",label:"Vibration avant à 400V — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_avant_m"},
    {id:"vib_ar_mms_avant_m",label:"Vibration arrière à 400V — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_arriere_m"},
    {id:"vib_ar_ge_avant_m",label:"Vibration arrière à 400V — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_arriere_m"},
    {id:"skf_av_rot_m",label:"Screen SKF avant rotation",type:"photo_skf",categorie:"Screen SKF avant au démontage",required:false},{id:"skf_ar_rot_m",label:"Screen SKF arrière rotation",type:"photo_skf",categorie:"Screen SKF arrière au démontage",required:false},
    {id:"int_560_p1_avant_m",label:"Intensité 560V — Ph.1",type:"mesure",unite:"A",required:false,groupe:"int560_avant_m"},
    {id:"int_560_p2_avant_m",label:"Intensité 560V — Ph.2",type:"mesure",unite:"A",required:false,groupe:"int560_avant_m"},
    {id:"int_560_p3_avant_m",label:"Intensité 560V — Ph.3",type:"mesure",unite:"A",required:false,groupe:"int560_avant_m"},
    {id:"tech_mesure_avant_m",label:"Qui a mesuré",type:"technicien",required:true},
  ],
  "Rotation avant démontage réducteur":[
    {id:"essai_vide_avant_r",label:"Essai à vide possible",type:"select",options:["Oui","Non"],required:true},
    {id:"essai_vide_avant_r_pourquoi",label:"Pourquoi essai à vide impossible",type:"text",required:true,dictee:true,condition:{champ:"essai_vide_avant_r",valeur:"Non"}},
    {id:"int_p1_avant_r",label:"Intensité Phase 1",type:"mesure",unite:"A",required:true,groupe:"int_avant_r"},
    {id:"int_p2_avant_r",label:"Intensité Phase 2",type:"mesure",unite:"A",required:false,groupe:"int_avant_r"},
    {id:"int_p3_avant_r",label:"Intensité Phase 3",type:"mesure",unite:"A",required:false,groupe:"int_avant_r"},
    {id:"int_560_p1_avant_r",label:"Intensité 560V — Ph.1",type:"mesure",unite:"A",required:false,groupe:"int560_avant_r"},
    {id:"int_560_p2_avant_r",label:"Intensité 560V — Ph.2",type:"mesure",unite:"A",required:false,groupe:"int560_avant_r"},
    {id:"int_560_p3_avant_r",label:"Intensité 560V — Ph.3",type:"mesure",unite:"A",required:false,groupe:"int560_avant_r"},
    ...champsVibrationsOrgane("r","réducteur","du réducteur"), // vibrations du réducteur : Oui / Non puis les mêmes mesures que le moteur
    {id:"tech_mesure_avant_r",label:"Qui a mesuré",type:"technicien",required:true},
  ],
  "Matériel au démontage moteur":[
    ...champsHpEtuvage("_m"), // nettoyage HP, mesures, étuvage (etuvage.js) puis la question « Moteur neuf »
    {id:"moteur_neuf",label:"Moteur neuf",type:"choix",options:CHOIX_OUI_NON_NS,required:true},
    ...champsAccouplementPoulie(), // accouplement et poulie : présence, type, dimensions, à changer ? ; au-dessus de « Présence d'un ventilateur » (demande du 29/10/2026)
    {id:"ventilateur_present",label:"Présence d\'un ventilateur",type:"oui_non",required:true,condition:siAncien},
    {id:"etat_ventilateur",label:"État ventilateur",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,condition:v=>siAncien(v)&&v.ventilateur_present==="Oui",groupe:"ventilateur_pair"},
    {id:"taille_ventilateur",label:"Taille ventilateur",type:"text",required:false,condition:v=>siAncien(v)&&v.ventilateur_present==="Oui",groupe:"ventilateur_pair"},
    ...champsCirclips(),
    {id:"rondelle_presence",label:"Rondelle souplesse — présence",type:"select",options:["Oui","Non"],required:false,condition:siAncien},
    {id:"rondelle_avant",label:"Rondelle souplesse avant",type:"select",options:["Oui","Non"],required:false,condition:v=>siAncien(v)&&v.rondelle_presence==="Oui",groupe:"rondelle_pair"},
    {id:"rondelle_arriere",label:"Rondelle souplesse arrière",type:"select",options:["Oui","Non"],required:false,condition:v=>siAncien(v)&&v.rondelle_presence==="Oui",groupe:"rondelle_pair"},
    {id:"type_roulement_av",label:"Type roulement avant",type:"roulement",required:true,condition:siAncien},
    {id:"etat_roulement_av",label:"État roulement avant",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"roulement_av_pair",condition:siAncien},{id:"roulement_av_change",label:"Roulement avant changé",type:"oui_non",required:false,groupe:"roulement_av_pair",condition:siAncien},
    {id:"etat_flasque_av",label:"État visuel flasque avant",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_av_pair",condition:siAncien},
    {id:"etat_arbre_av",label:"État visuel arbre avant",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_av_pair",condition:siAncien},
    {id:"mesure_flasque_av",label:"Mesure flasque avant",type:"number",unite:"mm",required:true,groupe:"flasque_av",condition:siAncien},
    {id:"mesure_arbre_av",label:"Mesure arbre avant",type:"number",unite:"mm",required:true,groupe:"flasque_av",condition:siAncien},
    {id:"joint_av",label:"Joints avant",type:"joints",required:false,groupe:"joint_av",condition:siAncien},
    {id:"type_roulement_ar",label:"Type roulement arrière",type:"roulement",required:true,condition:siAncien},
    {id:"etat_roulement_ar",label:"État roulement arrière",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"roulement_ar_pair",condition:siAncien},{id:"roulement_ar_change",label:"Roulement arrière changé",type:"oui_non",required:false,groupe:"roulement_ar_pair",condition:siAncien},
    {id:"etat_flasque_ar",label:"État visuel flasque arrière",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_ar_pair",condition:siAncien},
    {id:"etat_arbre_ar",label:"État visuel arbre arrière",type:"select",options:["OK","Marqué"],required:true,groupe:"visuel_ar_pair",condition:siAncien},
    {id:"mesure_flasque_ar",label:"Mesure flasque arrière",type:"number",unite:"mm",required:true,groupe:"flasque_ar",condition:siAncien},
    {id:"mesure_arbre_ar",label:"Mesure arbre arrière",type:"number",unite:"mm",required:true,groupe:"flasque_ar",condition:siAncien},
    {id:"joint_ar",label:"Joints arrière",type:"joints",required:false,groupe:"joint_ar",condition:siAncien},
    {id:"peinture",label:"Peinture à faire",type:"oui_non",required:true,condition:siAncien},
    {id:"etat_bobinage",label:"État visuel bobinage",type:"select",options:["RAS","Cuit","Sale","Vieux","HS"],required:true,groupe:"bob_rotor",condition:siAncien},
    {id:"etat_rotor",label:"État visuel rotor",type:"select",options:["RAS","Bleui","HS","Autre"],required:false,autreTexte:true,groupe:"bob_rotor",condition:siAncien},
    {id:"tech_demontage_m",label:"Qui a démonté",type:"technicien",required:true,condition:siAncien},
    {id:"marque_moteur_neuf",label:"Marque du moteur",type:"select",options:MARQUES_MOTEUR,required:false,autreTexte:true,condition:siNeuf,groupe:"neuf_marque_puiss"},
    {id:"puissance_moteur_neuf",label:"Puissance du moteur",type:"text",unite:"kW",unitesChoix:UNITES_PUISSANCE,required:false,condition:siNeuf,groupe:"neuf_marque_puiss"},
    {id:"vitesse_moteur_neuf",label:"Vitesse du moteur",type:"text",unite:"tr/mn",required:false,condition:siNeuf,groupe:"neuf_vit_type"},
    {id:"type_moteur_neuf",label:"Type du moteur",type:"text",required:false,condition:siNeuf,groupe:"neuf_vit_type"},
    {id:"numero_serie_moteur_neuf",label:"N° de série",type:"text",required:false,condition:siNeuf},
    champEssaisMoteurSeul("le réducteur","du réducteur"),
  ],
  [ETAPE_ESSAIS_MOTEUR_SEUL]:CHAMPS_ESSAIS_MOTEUR_SEUL,
  "Mécanique réducteur au démontage":[
    {id:"reducteur_neuf",label:"Réducteur neuf",type:"oui_non",required:true},
    {id:"type_roulement_av_r",label:"Type roulement avant réducteur",type:"roulement",required:true,condition:siReducteurAncien},
    {id:"etat_roulement_av_r",label:"État roulement avant réducteur",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"roulement_av_r_pair",condition:siReducteurAncien},{id:"roulement_av_r_change",label:"Roulement avant réducteur changé",type:"oui_non",required:false,groupe:"roulement_av_r_pair",condition:siReducteurAncien},
    {id:"joint_av_r",label:"Joints avant réducteur",type:"joints",required:false,groupe:"joint_av_r",condition:siReducteurAncien},
    {id:"type_roulement_ar_r",label:"Type roulement arrière réducteur",type:"roulement",required:true,condition:siReducteurAncien},
    {id:"etat_roulement_ar_r",label:"État roulement arrière réducteur",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"roulement_ar_r_pair",condition:siReducteurAncien},{id:"roulement_ar_r_change",label:"Roulement arrière réducteur changé",type:"oui_non",required:false,groupe:"roulement_ar_r_pair",condition:siReducteurAncien},
    {id:"joint_ar_r",label:"Joints arrière réducteur",type:"joints",required:false,groupe:"joint_ar_r",condition:siReducteurAncien},
    {id:"roulements_autres",label:"Autres roulements",type:"roulements_liste",required:false,condition:siReducteurAncien},
    ...champsAccouplementPoulie("_r",siReducteurAncien,"réducteur"), // accouplement et poulie du réducteur : présence, type, dimensions, à changer ?
    {id:"tech_demontage_r",label:"Qui a démonté le réducteur",type:"technicien",required:true,condition:siReducteurAncien},
    {id:"marque_reducteur_neuf",label:"Marque du réducteur",type:"select",options:MARQUES_REDUCTEUR,required:false,autreTexte:true,condition:siReducteurNeuf,groupe:"rneuve_marque_puiss"},
    {id:"puissance_reducteur_neuf",label:"Puissance",type:"text",unite:"kW",unitesChoix:UNITES_PUISSANCE,required:false,condition:siReducteurNeuf,groupe:"rneuve_marque_puiss"},
    {id:"numero_serie_reducteur_neuf",label:"N° de série",type:"text",required:false,condition:siReducteurNeuf,groupe:"rneuve_serie_type"},
    {id:"type_reducteur_neuf",label:"Type de réducteur",type:"text",required:false,condition:siReducteurNeuf,groupe:"rneuve_serie_type"},
    {id:"autres_pieces_reducteur",label:"Autres pièces détachées",type:"text",required:false,dictee:true},
    {id:"travaux_conseille",label:"Travaux conseillé/à effectuer",type:"text",required:true,dictee:true},
  ],
  [ETAPE_SUIVI_DEVIS]:CHAMPS_SUIVI_DEVIS,
  "Essais après remontage":[
    {id:"tech_remontage",label:"Qui a remonté",type:"technicien",required:true},
    {id:"essai_vide_apres",label:"Essai à vide possible",type:"select",options:["Oui","Non"],required:true},
    {id:"essai_vide_apres_pourquoi",label:"Pourquoi essai à vide impossible",type:"text",required:true,dictee:true,condition:{champ:"essai_vide_apres",valeur:"Non"}},
    {id:"int_p1_apres",label:"Intensité Phase 1",type:"mesure",unite:"A",required:true,groupe:"int_apres"},
    {id:"int_p2_apres",label:"Intensité Phase 2",type:"mesure",unite:"A",required:true,groupe:"int_apres"},
    {id:"int_p3_apres",label:"Intensité Phase 3",type:"mesure",unite:"A",required:true,groupe:"int_apres"},
    {id:"int_560_p1_apres",label:"Intensité 560V — Ph.1",type:"mesure",unite:"A",required:false,groupe:"int560_apres"},
    {id:"int_560_p2_apres",label:"Intensité 560V — Ph.2",type:"mesure",unite:"A",required:false,groupe:"int560_apres"},
    {id:"int_560_p3_apres",label:"Intensité 560V — Ph.3",type:"mesure",unite:"A",required:false,groupe:"int560_apres"},
    {id:"vib_av_mms_apres",label:"Vibration avant — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_av_apres"},
    {id:"vib_av_ge_apres",label:"Vibration avant — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_av_apres"},
    {id:"vib_ar_mms_apres",label:"Vibration arrière — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_ar_apres"},
    {id:"vib_ar_ge_apres",label:"Vibration arrière — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_ar_apres"},
    {id:"skf_av_rem",label:"Screen SKF avant remontage",type:"photo_skf",categorie:"Screen SKF avant au remontage",required:false},{id:"skf_ar_rem",label:"Screen SKF arrière remontage",type:"photo_skf",categorie:"Screen SKF arrière au remontage",required:false},{id:"resserage_plaque",label:"Resserrage plaque à bornes",type:"text",required:false,dictee:true},{id:"tech_essai",label:"Qui a essayé",type:"technicien",required:true},
    {id:"vib_r_av_mms_apres",label:"Vibration avant réducteur — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_r_avant_apres"},
    {id:"vib_r_av_ge_apres",label:"Vibration avant réducteur — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_r_avant_apres"},
    {id:"vib_r_ar_mms_apres",label:"Vibration arrière réducteur — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_r_arriere_apres"},
    {id:"vib_r_ar_ge_apres",label:"Vibration arrière réducteur — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_r_arriere_apres"},
    {id:"travaux_effectue",label:"Travaux effectué",type:"text",required:true,dictee:true},
  ],
  [ETAPE_QUALITE]:champsQualite("Moto-réducteur"),
};;

// condition d'affichage : fonction, {champ, valeur} (égal à), {champ, sauf} (différent de, y compris si pas encore répondu) ou liste de ces conditions (toutes vraies)
const condVraie=(cd,v)=>cd.sauf!==undefined?v[cd.champ]!==cd.sauf:v[cd.champ]===cd.valeur;
function champVisible(c,v){if(!c.condition)return true;if(typeof c.condition==="function")return c.condition(v);if(Array.isArray(c.condition))return c.condition.every(cd=>condVraie(cd,v));return condVraie(c.condition,v);}
// « required » peut être une fonction de la fiche (ex. gravure obligatoire seulement pour une cheminée SNCF)
function estRequis(c,v){return typeof c.required==="function"?!!c.required(v):!!c.required;}
// Photo obligatoire (fiche cheminée) : une photo de la catégorie, ou « photo impossible » avec une justification
// une photo appartient au champ par sa catégorie ; c.anciennesCategories garde reconnues les photos prises sous l'ancien nom après un renommage
function categorieDuChamp(c,p){return p.categorie_nom===c.categorie||(c.anciennesCategories||[]).includes(p.categorie_nom);}
function photoRequiseOk(c,v,photos){
  if(v[c.id]==="impossible")return String(v[c.id+"__just"]||"").trim().length>0;
  return (photos||[]).some(p=>categorieDuChamp(c,p));
}
function etapeOk(nom,v,nr,cs,photos,dejaValidee){
  if(nr)return String(v[cleNrJust(nom)]||"").trim()!=="";   // étape non réalisable : justification obligatoire
  const liste=(cs||CHAMPS)[nom]||[];
  const sp=sousParties(nom,liste,v,c=>champVisible(c,v)); // sous-parties « non réalisables » (sousParties.js)
  if(sp.manque)return false;
  for(const c of liste){
    if(!champVisible(c,v))continue;
    if(sp.nrIds.has(c.id))continue;
    if(dejaValidee&&c.pasSiValidee)continue; // étape validée avant l'ajout de cette obligation : on peut toujours la modifier
    if(c.type==="photo_requise"){if(c.required&&!photoRequiseOk(c,v,photos))return false;continue;}
    if(estRequis(c,v)&&!v[c.id])return false;
    if(c.orRequiredWith&&!v[c.id]&&!v[c.orRequiredWith])return false;
  }
  return true;
}
// Étape « entamée » : au moins une réponse saisie, une photo prise, une sous-partie ou l'étape entière cochée « non réalisable ». Sert à l'affichage seulement :
// gris « À faire » tant qu'on n'y a rien mis, rouge ❌ « Incomplète » si c'est entamé mais que des champs obligatoires manquent, bleu « Prête à valider » sinon.
// Les valeurs rangées toutes seules à l'ouverture (date d'entrée, DE, valeurs par défaut) ne comptent pas.
function etapeEntamee(nom,v,nr,cs,photos){
  if(nr)return true;
  if((photos||[]).some(p=>p.etape===nom))return true;
  const liste=(cs||CHAMPS)[nom]||[];
  if(sousParties(nom,liste,v,c=>champVisible(c,v)).liste.some(sp=>sp.nr))return true;
  return liste.some(c=>{
    if(c.type==="technicien"||c.type==="titre"||c.id==="de"||c.id==="date_entree"||!champVisible(c,v))return false;
    const x=v[c.id];if(x===undefined||x===null||String(x).trim()==="")return false;
    return c.defaut===undefined||String(x)!==String(c.defaut);
  });
}
const ETATS_ETAPE={
  afaire:{ico:"○",lib:"À faire",bord:"#CBD2D9",fond:"#F1F3F5",coul:"#6B7280"},
  incomplete:{ico:"❌",lib:"Incomplète",bord:"#C62828",fond:"#FDECEC",coul:"#B42318"},
  prete:{ico:"●",lib:"Prête à valider",bord:"#1B4F8A",fond:"#EEF4FF",coul:"#1B4F8A"},
};
function today(){return new Date().toISOString().split("T")[0];}

// ─── Délai client / échéance (delai.js : jours ouvrés = lundi-vendredi ; l'échéance est fixée dès la saisie, ou choisie en « Date précise ») ────────────
// L'échéance en vigueur dépend de la phase (delai.js, echeanceActive) : « devis à envoyer avant… » puis, bon de commande reçu, « à terminer avant… » ; en attente du client après « Devis envoyé » : aucune.
function urgenceInfo(v,statut){
  const a=echeanceActive(v,statut,STATUTS_CHANTIER);
  if(!a)return null;
  const ech=a.date;
  const j=joursOuvresRestants(ech);
  const echStr=ech.toLocaleDateString("fr-FR");
  const texte=(a.phase==="devis"?"devis à envoyer avant le ":"à terminer avant le ")+echStr;
  if(j<5)return{id:"urgent",label:"Urgent",color:"#D73A49",bg:"#FFF5F5",echeance:echStr,texte,phase:a.phase,jours:j};
  if(j<10)return{id:"rapide",label:"À faire rapidement",color:"#CA8A04",bg:"#FFFBEB",echeance:echStr,texte,phase:a.phase,jours:j};
  return{id:"ok",label:"À faire",color:"#22863A",bg:"#F0FFF4",echeance:echStr,texte,phase:a.phase,jours:j};
}
function fmt(iso){if(!iso)return "—";return new Date(iso).toLocaleDateString("fr-FR");}
// « Divers » en tête de la liste des catégories (demande du 30/12/2026)
const diversEnTete=liste=>[...liste.filter(c=>c.nom==="Divers"),...liste.filter(c=>c.nom!=="Divers")];
// ajoute les catégories demandées par le code quand la table categories_photos ne les a pas, et met « Divers » en premier
function avecCategoriesDemandees(liste){
  const manque=CATEGORIES_DEMANDEES.filter(n=>!liste.some(c=>c.nom===n)).map(n=>({nom:n,slug:slugCat(n)}));
  const i=liste.findIndex(c=>c.nom==="Divers");
  return diversEnTete(i<0?[...liste,...manque]:[...liste.slice(0,i),...manque,...liste.slice(i)]);
}
function slugCat(s){return s.toLowerCase().replace(/['\s]/g,"_").replace(/é|è|ê/g,"e").replace(/à|â/g,"a").replace(/î|ï/g,"i").replace(/[^a-z0-9_]/g,"");}
function slug(s){return (s||"").replace(/\s+/g,"_").replace(/[^a-zA-Z0-9_\-]/g,"").substring(0,30);}
function deSlug(de){return (de||"").replace(/-/g,"");}
function cheminFiche(v){const client=slug(v.client||"Client");const de=deSlug(v.de||"DE");const mat=slug(v.materiel_lieu||v.type_moteur||"Materiel");return {client,de,mat,chemin:client+"/"+de+"/"+mat};}
function statutInfo(id){return STATUTS_CHANTIER.find(s=>s.id===id)||STATUTS_CHANTIER[0];}
// pièce d'une fiche atelier encore « à commander » (les pièces « déjà commandées » ou « prises du stock » n'y sont pas)
const estAReco=p=>p.statut==="A_recommander"||!p.statut;
// Données d'une fiche pour l'export HTML / ZIP : valeurs, photos, statut, commentaires et pièces à commander (comme l'aperçu)
async function chargerPourExport(f,photosDeja){
  const [valRows,photoRows,pieceRows]=await Promise.all([
    db.get("fiche_valeurs","?fiche_id=eq."+f.id),
    photosDeja&&photosDeja.length?Promise.resolve(null):db.get("fiche_photos","?fiche_id=eq."+f.id+"&order=created_at"),
    db.get("suivi_pieces","?fiche_id=eq."+f.id),
  ]);
  const valeurs={};(Array.isArray(valRows)?valRows:[]).forEach(r=>{valeurs[r.champ_id]=r.valeur;});
  valeurs.de=valeurs.de||f.de;valeurs.client=valeurs.client||f.client;valeurs.materiel_lieu=valeurs.materiel_lieu||f.materiel;
  valeurs._type=f.type_materiel||"Moteur";
  const photos=photosDeja&&photosDeja.length?photosDeja:(Array.isArray(photoRows)?photoRows:[]).map(p=>({...p,url:db.photoUrl(p.storage_path)}));
  return {valeurs,photos,opts:{statut:f.statut_chantier||"A_demonter",commentaires:valeurs.__commentaires||"",pieces:Array.isArray(pieceRows)?pieceRows:[]}};
}
async function preparerArchive(f,photos){
  const d=await chargerPourExport(f,photos);
  return {de:d.valeurs.de,client:d.valeurs.client,lieu:d.valeurs.materiel_lieu,
    html:genHtml(d.valeurs,d.photos,d.opts.statut,d.opts.commentaires,d.opts.pieces,{},d.opts.champsData,d.opts.etapesData,d.opts)};
}
const estFichePrise=async id=>!!(await verrouDeAutrui(id));
// « Aide au devis » (AideDevis.js, demande du 28/12/2026) : administrateur et commercial
const voitAideDevis=moi=>!!moi&&(moi.profil==="admin"||moi.profil==="commercial");
const modeleFiche=type=>v=>({champs:champsPourFiche(type,v),etapes:insererEtapeSuiviDevis(etapesPourType(type,v),v,type||"Moteur")});
function useWidth(){const [w,setW]=useState(window.innerWidth);useEffect(()=>{const h=()=>setW(window.innerWidth);window.addEventListener("resize",h);return()=>window.removeEventListener("resize",h);},[]);return w;}
function grilleCols(n,width){if(width<600)return 1;if(width>=900)return n;return Math.min(n,2);}

function fmtJoints(val){
  try{
    const arr=JSON.parse(val||"[]");
    if(!Array.isArray(arr)||arr.length===0)return "";
    return arr.map(function(x){
      if(x.type==="VA"||x.type==="VS")return x.type+(x.int||"?");
      return (x.int||"?")+"x"+(x.ext||"?")+"x"+(x.ep||"?")+" "+(x.type==="Double"?"DL":"SL");
    }).join(", ");
  }catch(e){return "";}
}
function detecterPieces(v,typeMat){
  const pieces=[];const mauvais=["Usé","HS","Cassé","Bleui","Cuit"];
  function ajouterJoints(champId,label){
    const txt=fmtJoints(v[champId]);
    if(txt)pieces.push({designation:label,reference:txt});
  }
  // Commun moteur
  if((v.etat_roulement_av&&mauvais.includes(v.etat_roulement_av))||v.roulement_av_change==="Oui")pieces.push({designation:"Roulement avant moteur",reference:(v.type_roulement_av||"").replace("Autre:","").trim()});
  if((v.etat_roulement_ar&&mauvais.includes(v.etat_roulement_ar))||v.roulement_ar_change==="Oui")pieces.push({designation:"Roulement arrière moteur",reference:(v.type_roulement_ar||"").replace("Autre:","").trim()});
  ajouterJoints("joint_av","Joint à lèvres avant moteur");
  ajouterJoints("joint_ar","Joint à lèvres arrière moteur");
  if(v.etat_ventilateur&&mauvais.includes(v.etat_ventilateur))pieces.push({designation:typeMat==="Ventilateur"?"Ventilateur de refroidissement du moteur":"Ventilateur",reference:v.taille_ventilateur||""});
  // accouplement et poulie à changer (type et dimensions saisis au démontage) : moteur, puis réducteur
  const refTransmission=(p,sfx)=>[v[p+"_type"+sfx],v[p+"_dim"+sfx]].map(x=>String(x||"").trim()).filter(Boolean).join(" — ");
  [["accoup","Accouplement"],["poulie","Poulie"]].forEach(([p,nom])=>{
    if(v.moteur_neuf!=="Oui"&&v[p+"_present"]==="Oui"&&v[p+"_change"]==="Oui")pieces.push({designation:nom+" moteur",reference:refTransmission(p,"")});
    if(typeMat==="Moto-réducteur"&&v.reducteur_neuf!=="Oui"&&v[p+"_present_r"]==="Oui"&&v[p+"_change_r"]==="Oui")pieces.push({designation:nom+" réducteur",reference:refTransmission(p,"_r")});
  });
  if(v.etat_bobinage&&mauvais.includes(v.etat_bobinage))pieces.push({designation:"Bobinage stator",reference:""});
  if(v.etat_rotor&&mauvais.includes(v.etat_rotor))pieces.push({designation:"Rotor",reference:""});
  // Spécifique pompe
  if(typeMat==="Pompe"){
    if(v.type_gm_fixe&&!garnitureAbsente(v)){
      const ref=(v.type_gm_fixe||"").replace("Autre:","").trim()+" "+(v.diametre_gm_fixe||"");
      pieces.push({designation:"GM fixe",reference:ref.trim()});
    }
    if(v.type_gm_mobile&&!garnitureAbsente(v)){
      const ref=(v.type_gm_mobile||"").replace("Autre:","").trim()+" "+(v.diametre_gm_mobile||"");
      pieces.push({designation:"GM mobile",reference:ref.trim()});
    }
    if(v.roulement_av_p_present!=="Non"&&((v.etat_roulement_av_p&&mauvais.includes(v.etat_roulement_av_p))||v.roulement_av_p_change==="Oui"))pieces.push({designation:"Roulement avant pompe",reference:(v.type_roulement_av_p||"").replace("Autre:","").trim()});
    if(v.roulement_ar_p_present!=="Non"&&((v.etat_roulement_ar_p&&mauvais.includes(v.etat_roulement_ar_p))||v.roulement_ar_p_change==="Oui"))pieces.push({designation:"Roulement arrière pompe",reference:(v.type_roulement_ar_p||"").replace("Autre:","").trim()});
    ajouterJoints("joint_av_p","Joint à lèvres avant pompe");
    ajouterJoints("joint_ar_p","Joint à lèvres arrière pompe");
    if(v.remplacement_jc==="Oui")pieces.push({designation:"Joint de corps",reference:v.matiere_taille_jc||""});
  }
  // Spécifique ventilateur
  if(typeMat==="Ventilateur"){
    const refRoue=(v.roue_ref_neuve||[v.turbine_diametre&&"Ø"+v.turbine_diametre,v.turbine_hauteur&&"H"+v.turbine_hauteur,v.helice_diametre&&"Ø"+v.helice_diametre,v.rotor_diametre&&"Ø"+v.rotor_diametre].filter(Boolean).join(" ")).trim();
    if((v.etat_roue&&ETATS_ROUE_A_CHANGER.includes(v.etat_roue))||v.roue_remplacement==="Oui")pieces.push({designation:"Roue / hélice du ventilateur",reference:refRoue});
    if((v.etat_roulement_av_v&&mauvais.includes(v.etat_roulement_av_v))||v.roulement_av_v_change==="Oui")pieces.push({designation:"Roulement côté entraînement ventilateur",reference:(v.type_roulement_av_v||"").replace("Autre:","").trim()});
    if((v.etat_roulement_ar_v&&mauvais.includes(v.etat_roulement_ar_v))||v.roulement_ar_v_change==="Oui")pieces.push({designation:"Roulement côté opposé ventilateur",reference:(v.type_roulement_ar_v||"").replace("Autre:","").trim()});
    ajouterJoints("joint_av_v","Joint à lèvres côté entraînement ventilateur");
    ajouterJoints("joint_ar_v","Joint à lèvres côté opposé ventilateur");
    if(v.courroies_changees==="Oui"||(v.etat_courroies&&["Usées","Fissurées","HS"].includes(v.etat_courroies)))pieces.push({designation:"Courroies",reference:[v.nb_courroies&&v.nb_courroies+" ×",(v.profil_courroie||"").replace("Autre:","")].filter(Boolean).join(" ").trim()});
    if(v.etat_poulie_moteur&&mauvais.includes(v.etat_poulie_moteur))pieces.push({designation:"Poulie moteur",reference:v.diam_poulie_moteur?"Ø"+v.diam_poulie_moteur:""});
    if(v.etat_poulie_vent&&mauvais.includes(v.etat_poulie_vent))pieces.push({designation:"Poulie ventilateur",reference:v.diam_poulie_vent?"Ø"+v.diam_poulie_vent:""});
    if(v.accouplement_change==="Oui"||(v.etat_accouplement&&mauvais.includes(v.etat_accouplement)))pieces.push({designation:"Accouplement / élastique",reference:v.type_accouplement||""});
    if(v.silentblocs_changes==="Oui"||(v.etat_silentblocs&&["Durcis","Écrasés","HS"].includes(v.etat_silentblocs)))pieces.push({designation:"Silentblocs / amortisseurs",reference:""});
  }
  // Spécifique réducteur
  if(typeMat==="Moto-réducteur"){
    if((v.etat_roulement_av_r&&mauvais.includes(v.etat_roulement_av_r))||v.roulement_av_r_change==="Oui")pieces.push({designation:"Roulement avant réducteur",reference:(v.type_roulement_av_r||"").replace("Autre:","").trim()});
    if((v.etat_roulement_ar_r&&mauvais.includes(v.etat_roulement_ar_r))||v.roulement_ar_r_change==="Oui")pieces.push({designation:"Roulement arrière réducteur",reference:(v.type_roulement_ar_r||"").replace("Autre:","").trim()});
    ajouterJoints("joint_av_r","Joint à lèvres avant réducteur");
    ajouterJoints("joint_ar_r","Joint à lèvres arrière réducteur");
    try{
      const autres=JSON.parse(v.roulements_autres||"[]");
      if(Array.isArray(autres))autres.forEach(function(r){
        if((r.etat&&mauvais.includes(r.etat))||r.change==="Oui")pieces.push({designation:"Roulement (autre) réducteur",reference:(r.type||"").replace("Autre:","").trim()});
      });
    }catch(e){}
  }
  return pieces;
}

const S={
  app:{fontFamily:"system-ui,-apple-system,sans-serif",background:"#F5F6F8",minHeight:"100vh",color:"#1A1A2E"},
  hdr:{background:"#1B4F8A",color:"#fff",padding:"8px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",position:"sticky",top:0,zIndex:100,boxShadow:"0 2px 8px rgba(0,0,0,0.2)"},
  p1:{background:"#1B4F8A",color:"#fff",border:"none",padding:"9px 20px",borderRadius:6,fontWeight:600,fontSize:14,cursor:"pointer",display:"flex",alignItems:"center",gap:6},
  p2:{background:"#fff",color:"#1B4F8A",border:"1.5px solid #1B4F8A",padding:"8px 18px",borderRadius:6,fontWeight:600,fontSize:14,cursor:"pointer"},
  pDanger:{background:"#D73A49",color:"#fff",border:"none",padding:"7px 14px",borderRadius:6,fontWeight:600,fontSize:13,cursor:"pointer"},
  card:{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",padding:"16px 20px",marginBottom:16},
  cAct:{background:"#fff",borderRadius:10,border:"2px solid #1B4F8A",padding:"16px 20px",marginBottom:16},
  cDone:{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",marginBottom:12,overflow:"hidden"},
  cLock:{background:"#F5F6F8",borderRadius:10,border:"1px solid #E2E6EA",padding:"12px 20px",marginBottom:12,opacity:0.5},
  lbl:{fontSize:11,fontWeight:600,color:"#6B7280",textTransform:"uppercase",letterSpacing:".06em",display:"block",marginBottom:3},
  inp:{width:"100%",padding:"7px 9px",borderRadius:6,border:"1.5px solid #D1D5DB",fontSize:13,boxSizing:"border-box",background:"#fff"},
  inpErr:{width:"100%",padding:"7px 9px",borderRadius:6,border:"1.5px solid #D73A49",fontSize:13,boxSizing:"border-box",background:"#FFF5F5"},
  sel:{width:"100%",padding:"7px 9px",borderRadius:6,border:"1.5px solid #D1D5DB",fontSize:13,background:"#fff"},
  alert:{background:"#FFF5F5",border:"1.5px solid #D73A49",borderRadius:6,padding:"5px 9px",fontSize:11,color:"#D73A49",display:"flex",alignItems:"center",gap:5,marginTop:3},
  ok:{background:"#F0FFF4",border:"1px solid #22863A",borderRadius:6,padding:"8px 14px",fontSize:13,color:"#22863A",display:"flex",alignItems:"center",gap:8,marginBottom:14},
  info:{background:"#EEF4FF",border:"1px solid #1B4F8A",borderRadius:6,padding:"8px 14px",fontSize:13,color:"#1B4F8A",display:"flex",alignItems:"center",gap:8,marginBottom:14},
  tech:{background:"#EEF4FF",borderRadius:8,padding:"8px 14px",display:"flex",alignItems:"center",gap:10,marginBottom:14},
  nr:{border:"1.5px solid #E2E6EA",borderRadius:8,padding:"8px 14px",display:"flex",alignItems:"center",gap:10,marginBottom:14,cursor:"pointer"},
};


function ChampClient({valeur,onChange,clients,onAddClient}){
  const [q,setQ]=useState(valeur||"");const [ouvert,setOuvert]=useState(false);const [modeAutre,setModeAutre]=useState(false);const ref=useRef(null);
  // une fiche enregistrée se rouvre avant que ses valeurs soient lues : sans cette ligne le client enregistré restait invisible dans la case (demande du 28/10/2026)
  useEffect(()=>{setQ(valeur||"");},[valeur]);
  useEffect(()=>{function close(e){if(ref.current&&!ref.current.contains(e.target))setOuvert(false);}document.addEventListener("mousedown",close);return()=>document.removeEventListener("mousedown",close);},[]);
  const filtres=q.length>0?clients.filter(c=>c.toLowerCase().includes(q.toLowerCase())):clients.slice(0,8);
  function select(c){if(c==="Autre"){setModeAutre(true);setQ("");onChange("");}else{setQ(c);onChange(c);setOuvert(false);setModeAutre(false);}}
  async function enregistrer(){if(!q.trim())return;try{await db.post("clients",{nom:q.trim()});onAddClient(q.trim());}catch(e){}onChange(q.trim());setModeAutre(false);setOuvert(false);}
  if(modeAutre)return(<div><div style={{display:"flex",gap:8}}><input type="text" value={q} onChange={e=>{setQ(e.target.value);onChange(e.target.value);}} placeholder="Nom du client..." style={{...S.inp,flex:1}}/><button onClick={enregistrer} style={{...S.p1,fontSize:12,padding:"6px 12px",whiteSpace:"nowrap"}}>+ Enregistrer</button><button onClick={()=>{setModeAutre(false);setQ("");}} style={{...S.p2,fontSize:12,padding:"6px 10px"}}>✕</button></div></div>);
  return(<div ref={ref} style={{position:"relative"}}>
    <input type="text" value={q} onChange={e=>{setQ(e.target.value);setOuvert(true);onChange(e.target.value);}} onFocus={()=>setOuvert(true)} placeholder="Tapez pour rechercher..." style={S.inp}/>
    {ouvert&&<div style={{position:"absolute",top:"100%",left:0,right:0,background:"#fff",border:"1.5px solid #D1D5DB",borderRadius:6,boxShadow:"0 4px 16px rgba(0,0,0,0.12)",zIndex:50,maxHeight:200,overflowY:"auto"}}>
      {filtres.map(c=><div key={c} onClick={()=>select(c)} style={{padding:"7px 12px",cursor:"pointer",fontSize:13,borderBottom:"1px solid #F3F4F6"}} onMouseOver={e=>e.currentTarget.style.background="#F5F6F8"} onMouseOut={e=>e.currentTarget.style.background="transparent"}>{c}</div>)}
      <div onClick={()=>select("Autre")} style={{padding:"7px 12px",cursor:"pointer",fontSize:13,color:"#E8720C",fontWeight:600,borderTop:"1px solid #E2E6EA"}}>+ Autre (nouveau client)</div>
    </div>}
  </div>);
}

function ChampTechnicien({valeur,onChange,techs}){
  var isA=valeur&&!techs.filter(function(t){return t!=="Autre";}).includes(valeur);
  return(<div style={{display:"flex",flexDirection:"column",gap:6}}>
    <select value={isA?"Autre":(valeur||"")} onChange={function(e){if(e.target.value==="Autre")onChange("Autre:");else onChange(e.target.value);}} style={S.sel}>
      <option value="">{"Selectionner"}</option>
      {techs.map(function(t){return <option key={t} value={t}>{t}</option>;})}
    </select>
    {(isA||valeur?.startsWith("Autre:"))&&<input type="text" placeholder="Prenom Nom..." value={valeur?.replace("Autre:","")||""} onChange={function(e){onChange("Autre:"+e.target.value);}} style={S.inp}/>}
  </div>);
}

function ChampRoulement({valeur,onChange}){
  const isAutre=valeur&&!ROULEMENTS.slice(0,-1).includes(valeur);
  return(<div style={{display:"flex",flexDirection:"column",gap:6}}><select value={isAutre?"Autre":(valeur||"")} onChange={e=>{if(e.target.value==="Autre")onChange("Autre:");else onChange(e.target.value);}} style={S.sel}><option value="">— Sélectionner</option>{ROULEMENTS.map(r=><option key={r}>{r}</option>)}</select>{(isAutre||valeur?.startsWith("Autre:"))&&<input type="text" placeholder="Référence précise..." value={valeur?.replace("Autre:","")||""} onChange={e=>onChange("Autre:"+e.target.value)} style={S.inp}/>}</div>);
}


function ChampOhm({champId,valeur,onChange}){
  var parts=(valeur||"").split("_");
  var val=parts[0]||"";
  var unite=parts[1]||"GΩ";
  function upd(v,u){onChange(champId,(v||"")+"_"+(u||"GΩ"));}
  return(<div style={{display:"flex",gap:6,alignItems:"center"}}>
    <input type="number" value={val} onChange={function(e){upd(e.target.value,unite);}} style={{...S.inp,flex:1}} placeholder="Valeur"/>
    <select value={unite} onChange={function(e){upd(val,e.target.value);}} style={{...S.sel,width:72}}>
      <option value="kΩ">kΩ</option>
      <option value="MΩ">MΩ</option>
      <option value="GΩ">GΩ</option>
      <option value="TΩ">TΩ</option>
    </select>
  </div>);
}

function ChampJoints({champId,valeur,onChange}){
  function parse(v){try{return JSON.parse(v||"[]");}catch(e){return[];}}
  function save(arr){onChange(champId,JSON.stringify(arr));}
  var joints=parse(valeur);
  function addJ(){save(joints.concat([{type:"",int:"",ext:"",ep:""}]));}
  function delJ(n){save(joints.filter(function(_,j){return j!==n;}));}
  function updJ(n,f,v){save(joints.map(function(x,j){return j===n?Object.assign({},x,JSON.parse("{\""+f+"\":\""+v+"\"}")):x;}));}
  return(
    <div style={{display:"flex",flexDirection:"column",gap:8}}>
      {joints.map(function(j,n){return(
        <div key={n} style={{border:"1px solid #E2E6EA",borderRadius:8,padding:"8px 10px",background:"#F8F9FA"}}>
          <div style={{display:"flex",gap:6,alignItems:"center",marginBottom:j.type?6:0}}>
            <select value={j.type||""} onChange={function(e){updJ(n,"type",e.target.value);}} style={{...S.sel,flex:1}}>
              <option value="">{"Type joint"}</option>
              <option value="VA">VA</option>
              <option value="VS">VS</option>
              <option value="Simple">{"Simple levre"}</option>
              <option value="Double">{"Double levre"}</option>
            </select>
            <button onClick={function(){delJ(n);}} style={{background:"#FFF5F5",border:"1px solid #D73A49",borderRadius:6,color:"#D73A49",padding:"4px 8px",cursor:"pointer",fontSize:12}}>{"X"}</button>
          </div>
          {(j.type==="VA"||j.type==="VS")&&(
            <div style={{display:"flex",gap:8,alignItems:"center"}}>
              <input type="number" placeholder="diam int" value={j.int||""} onChange={function(e){updJ(n,"int",e.target.value);}} style={{...S.inp,width:80}}/>
              <span style={{fontSize:12,color:"#1B4F8A",fontWeight:600}}>{j.type}{j.int||"?"}</span>
            </div>
          )}
          {(j.type==="Simple"||j.type==="Double")&&(
            <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
              <input type="number" placeholder="int" value={j.int||""} onChange={function(e){updJ(n,"int",e.target.value);}} style={{...S.inp,width:65}}/>
              <span>{"x"}</span>
              <input type="number" placeholder="ext" value={j.ext||""} onChange={function(e){updJ(n,"ext",e.target.value);}} style={{...S.inp,width:65}}/>
              <span>{"x"}</span>
              <input type="number" placeholder="ep" value={j.ep||""} onChange={function(e){updJ(n,"ep",e.target.value);}} style={{...S.inp,width:55}}/>
              <span style={{fontSize:11,color:"#9CA3AF"}}>{j.type==="Double"?"DL":"SL"}</span>
            </div>
          )}
        </div>
      );})}
      <button onClick={addJ} style={{...S.p2,fontSize:12,padding:"6px 12px",color:"#22863A",borderColor:"#22863A"}}>{"+ Ajouter joint"}</button>
    </div>
  );
}

function ChampRoulementsListe({champId,valeur,onChange}){
  function parse(v){try{return JSON.parse(v||"[]");}catch(e){return[];}}
  function save(arr){onChange(champId,JSON.stringify(arr));}
  const rlts=parse(valeur);
  function addR(){save(rlts.concat([{type:"",etat:"",change:""}]));}
  function delR(n){save(rlts.filter((_,j)=>j!==n));}
  function updR(n,f,v){save(rlts.map((x,j)=>j===n?{...x,[f]:v}:x));}
  return(
    <div style={{display:"flex",flexDirection:"column",gap:8}}>
      {rlts.map((r,n)=>{
        const isAutre=r.type&&!ROULEMENTS.slice(0,-1).includes(r.type);
        return(<div key={n} style={{border:"1px solid #E2E6EA",borderRadius:8,padding:"8px 10px",background:"#F8F9FA"}}>
          <div style={{display:"flex",gap:6,alignItems:"center",marginBottom:6}}>
            <select value={isAutre?"Autre":(r.type||"")} onChange={e=>{if(e.target.value==="Autre")updR(n,"type","Autre:");else updR(n,"type",e.target.value);}} style={{...S.sel,flex:1}}>
              <option value="">Type roulement</option>
              {ROULEMENTS.map(rr=><option key={rr}>{rr}</option>)}
            </select>
            <button onClick={()=>delR(n)} style={{background:"#FFF5F5",border:"1px solid #D73A49",borderRadius:6,color:"#D73A49",padding:"4px 8px",cursor:"pointer",fontSize:12}}>X</button>
          </div>
          {(isAutre||r.type?.startsWith("Autre:"))&&<input type="text" placeholder="Référence précise..." value={r.type?.replace("Autre:","")||""} onChange={e=>updR(n,"type","Autre:"+e.target.value)} style={{...S.inp,marginBottom:6}}/>}
          <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
            <select value={r.etat||""} onChange={e=>updR(n,"etat",e.target.value)} style={{...S.sel,flex:1,minWidth:110}}>
              <option value="">État</option>
              <option value="RAS">RAS</option><option value="Usé">Usé</option><option value="HS">HS</option><option value="Cassé">Cassé</option>
            </select>
            <select value={r.change||""} onChange={e=>updR(n,"change",e.target.value)} style={{...S.sel,flex:1,minWidth:110}}>
              <option value="">Changé ?</option>
              <option value="Oui">Changé</option><option value="Non">Non changé</option>
            </select>
          </div>
        </div>);
      })}
      <button onClick={addR} style={{...S.p2,fontSize:12,padding:"6px 12px",color:"#22863A",borderColor:"#22863A"}}>+ Ajouter un roulement</button>
    </div>
  );
}

function appendTexte(actuel,nouveau){const a=(actuel||"").trim();return a?a+" "+nouveau:nouveau;}
function BoutonDictee({onTexte}){
  const [ecoute,setEcoute]=useState(false);
  const recRef=useRef(null);
  function toggle(e){
    e.preventDefault();
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){alert("Dictée vocale non supportée par ce navigateur.");return;}
    if(ecoute){recRef.current&&recRef.current.stop();return;}
    const rec=new SR();
    rec.lang="fr-FR";rec.interimResults=false;rec.maxAlternatives=1;
    rec.onresult=ev=>{onTexte(ev.results[0][0].transcript);};
    rec.onend=()=>setEcoute(false);
    rec.onerror=()=>setEcoute(false);
    recRef.current=rec;
    setEcoute(true);
    rec.start();
  }
  return <button type="button" onClick={toggle} title="Dictée vocale" style={{background:ecoute?"#D73A49":"#EEF4FF",color:ecoute?"#fff":"#1B4F8A",border:"none",borderRadius:6,padding:"8px 12px",cursor:"pointer",fontSize:15,flexShrink:0,alignSelf:"flex-start"}}>{ecoute?"⏺":"🎤"}</button>;
}
function ChampTexteDictee({champId,valeur,onChange,erreur}){
  return(<div style={{display:"flex",gap:6,alignItems:"flex-start"}}>
    <textarea value={valeur||""} onChange={e=>onChange(champId,e.target.value)} style={{...(erreur?S.inpErr:S.inp),minHeight:60,resize:"vertical",fontFamily:"inherit",flex:1}} placeholder="—"/>
    <BoutonDictee onTexte={txt=>onChange(champId,appendTexte(valeur,txt))}/>
  </div>);
}

function BoutonPhotoSkf({categorie,ficheId,cheminBase,photos=[],onPhotoAdded}){
  var uplState=React.useState(false);
  var upl=uplState[0]; var setUpl=uplState[1];
  var vueState=React.useState(false);
  var photo=photos.find(function(p){return p.categorie_nom===categorie;});
  function upload(file){
    if(!file)return;
    setUpl(true);
    var ext=file.name.split(".").pop();
    var slug=categorie.toLowerCase().replace(/[^a-z0-9]/g,"_");
    var path=(cheminBase||"photos")+"/"+slug+"."+ext;
    db.uploadPhoto(path,file).then(function(){
      return db.post("fiche_photos",{fiche_id:ficheId,storage_path:path,nom_fichier:file.name,categorie_nom:categorie,categorie_slug:slugCat(categorie),etape:""});
    }).then(function(rec){
      if(rec&&rec[0])onPhotoAdded(Object.assign({},rec[0],{url:db.photoUrl(path)}));
      setUpl(false);
    }).catch(function(err){alert("Erreur: "+err.message);setUpl(false);});
  }
  return(<div style={{display:"flex",gap:8,alignItems:"center",marginTop:4,flexWrap:"wrap"}}>
    <span style={{fontSize:12,fontWeight:600,color:"#374151"}}>{categorie}</span>
    {photo&&<div style={{display:"flex",gap:8,alignItems:"center"}}>
      <img src={photo.url} alt={categorie} style={{width:60,height:45,objectFit:"cover",borderRadius:6,border:"1px solid #E2E6EA",cursor:"pointer"}} onClick={function(){vueState[1](true);}}/>
      {vueState[0]&&<Visionneuse photos={[photo]} index={0} onIndex={function(){}} onFermer={function(){vueState[1](false);}}/>}
      <span style={{fontSize:11,color:"#22863A"}}>{"OK"}</span>
    </div>}
    {ficheId
      ?<SourcesPhoto multiple={false} petit occupe={upl} onFichiers={function(fs){upload(fs[0]);}} styleBouton={S.p2}/>
      :<span style={{fontSize:11,color:"#9CA3AF"}}>Enregistrez la fiche pour ajouter cette photo</span>}
  </div>);
}

function ChampGarnitureMobile({valeur,onChange}){
  const isAutre=valeur&&!GM_MOBILE_OPTIONS.slice(0,-1).includes(valeur);
  return(<div style={{display:"flex",flexDirection:"column",gap:6}}>
    <select value={isAutre?"Autre":(valeur||"")} onChange={e=>{if(e.target.value==="Autre")onChange("Autre:");else onChange(e.target.value);}} style={S.sel}>
      <option value="">— Sélectionner</option>
      {GM_MOBILE_OPTIONS.map(r=><option key={r}>{r}</option>)}
    </select>
    {(isAutre||valeur?.startsWith("Autre:"))&&<input type="text" placeholder="Référence précise..." value={valeur?.replace("Autre:","")||""} onChange={e=>onChange("Autre:"+e.target.value)} style={S.inp}/>}
  </div>);
}

function ChampGarnitureFixe({valeur,onChange}){
  const isAutre=valeur&&!GM_FIXE_OPTIONS.slice(0,-1).includes(valeur);
  return(<div style={{display:"flex",flexDirection:"column",gap:6}}>
    <select value={isAutre?"Autre":(valeur||"")} onChange={e=>{if(e.target.value==="Autre")onChange("Autre:");else onChange(e.target.value);}} style={S.sel}>
      <option value="">— Sélectionner</option>
      {GM_FIXE_OPTIONS.map(r=><option key={r}>{r}</option>)}
    </select>
    {(isAutre||valeur?.startsWith("Autre:"))&&<input type="text" placeholder="Référence précise..." value={valeur?.replace("Autre:","")||""} onChange={e=>onChange("Autre:"+e.target.value)} style={S.inp}/>}
  </div>);
}

function SectionPhotos({etape,ficheId,cheminBase,categories,photos,toutes,onPhotoAdded,onPhotoRemoved,tablePhotos="fiche_photos"}){
  const [uploading,setUploading]=useState(false);const [cat,setCat]=useState("");const [apercu,setApercu]=useState(null);const [errMsg,setErrMsg]=useState("");
  const [aSupprimer,setASupprimer]=useState(null);const [suppression,setSuppression]=useState(false);
  const [survol,zoneProps]=useDepotImages(fs=>deposer(fs));
  const photosEtape=photos.filter(p=>p.etape===etape);
  // numéro suivant dans la catégorie : jamais un nom déjà pris (même après une suppression, même dans une autre étape)
  async function envoyer(file,decalage){
    const catObj=categories.find(c=>c.nom===cat)||{slug:slugCat(cat),nom:cat};
    const memeCat=(toutes||photos).filter(p=>p.categorie_slug===catObj.slug||(p.nom_fichier||"").startsWith(catObj.slug+"_"));
    const dernier=memeCat.reduce((m,p)=>{const k=parseInt(((p.nom_fichier||"").match(/_(\d+)\.[^.]+$/)||[])[1],10);return isNaN(k)?m:Math.max(m,k);},0);
    const count=Math.max(memeCat.length,dernier)+1+decalage;
    const ext=file.name.match(/\.[^.]+$/)?.[0]||".jpg";
    const nomFichier=`${catObj.slug}_${count}${ext}`;
    const path=cheminBase+"/"+nomFichier;
    await db.uploadPhoto(path,file);
    const photoData={fiche_id:ficheId||null,etape,categorie_slug:catObj.slug,categorie_nom:catObj.nom,nom_fichier:nomFichier,storage_path:path};
    if(ficheId){
      let rec=await db.post(tablePhotos,photoData);
      // table sans les colonnes "etape" / "categorie_slug" (photos de chantier) : on enregistre l'essentiel
      if(!(Array.isArray(rec)&&rec[0])&&tablePhotos!=="fiche_photos")rec=await db.post(tablePhotos,{fiche_id:ficheId,categorie_nom:catObj.nom,nom_fichier:nomFichier,storage_path:path});
      if(!(Array.isArray(rec)&&rec[0])){await db.deleteFile(path);throw new Error("La photo n'a pas pu être rattachée à la fiche.");}
    }
    onPhotoAdded({...photoData,url:db.photoUrl(path)});
  }
  async function deposer(fs){
    if(!cat){setErrMsg("Choisissez d'abord une catégorie, puis ajoutez la photo.");return;}
    setUploading(true);setErrMsg("");
    try{for(let i=0;i<fs.length;i++)await envoyer(fs[i],i);setCat("");}catch(err){setErrMsg("Erreur upload : "+err.message);}
    setUploading(false);
  }
  async function confirmerSuppression(){
    const p=aSupprimer;if(!p)return;setSuppression(true);setErrMsg("");
    try{await supprimerPhotoEnBase(p,tablePhotos,ficheId);if(onPhotoRemoved)onPhotoRemoved(p);if(apercu===p)setApercu(null);setASupprimer(null);}
    catch(err){setErrMsg("Erreur suppression : "+err.message);}
    setSuppression(false);
  }
  return(<div {...zoneProps} style={{background:"#F8F9FA",borderRadius:8,padding:"10px 12px",marginTop:6,marginBottom:14,...styleDepot(survol)}}>
    <p style={{fontSize:11,fontWeight:600,color:"#6B7280",textTransform:"uppercase",letterSpacing:".05em",margin:"0 0 8px"}}>📷 Photos — {etape}</p>
    {photosEtape.length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:8}}>{photosEtape.map((p,i)=><div key={i} onClick={()=>setApercu(p)} style={{cursor:"pointer",position:"relative"}}><CroixPhoto onClick={()=>setASupprimer(p)}/><img src={p.url} alt={p.categorie_nom} style={{width:60,height:60,objectFit:"cover",borderRadius:5,border:"1.5px solid #E2E6EA",display:"block"}} onError={e=>e.target.src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='60'%3E%3Crect width='60' height='60' fill='%23eee'/%3E%3C/svg%3E"}/><div style={{position:"absolute",bottom:0,left:0,right:0,background:"rgba(0,0,0,0.6)",borderRadius:"0 0 4px 4px",padding:"2px 3px",fontSize:8,color:"#fff",textAlign:"center"}}>{p.categorie_nom}</div></div>)}</div>}
    <ConfirmerSuppressionPhoto photo={aSupprimer} occupe={suppression} onConfirmer={confirmerSuppression} onAnnuler={()=>setASupprimer(null)} styleBouton={S.p2} styleBoutonDanger={S.pDanger}/>
    <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}><select value={cat} onChange={e=>setCat(e.target.value)} style={{...S.sel,flex:1,minWidth:130,fontSize:12}}><option value="">— Catégorie</option>{categories.map(c=><option key={c.nom}>{c.nom}</option>)}</select></div>
    <div style={{marginTop:8}}><SourcesPhoto occupe={uploading} onFichiers={deposer} styleBouton={S.p2}/></div>
    {errMsg&&<p style={{fontSize:11,color:"#D73A49",marginTop:4}}>{errMsg}</p>}
    {apercu&&<Visionneuse photos={photosEtape} index={Math.max(0,photosEtape.indexOf(apercu))} onIndex={k=>setApercu(photosEtape[k])} onFermer={()=>setApercu(null)}/>}
  </div>);
}

// Bouton rond « ? » à côté d'un libellé : explique où trouver l'information (aide : texte ou {texte, image})
function EnteteAide({lbl,aide}){
  const [ouvert,setOuvert]=useState(false);
  const a=typeof aide==="string"?{texte:aide}:aide;
  return(<div>
    <div style={{display:"flex",alignItems:"center",gap:8}}>{lbl}<button type="button" onClick={()=>setOuvert(o=>!o)} aria-label="Aide : où trouver cette information ?" aria-expanded={ouvert} title="Où trouver cette information ?" style={{width:28,height:28,borderRadius:"50%",border:"1.5px solid #1B4F8A",background:ouvert?"#1B4F8A":"#fff",color:ouvert?"#fff":"#1B4F8A",fontWeight:700,fontSize:14,lineHeight:1,cursor:"pointer",padding:0,flexShrink:0,marginBottom:3}}>?</button></div>
    {ouvert&&<div style={{background:"#EEF4FF",border:"1px solid #1B4F8A",borderRadius:8,padding:"9px 12px",fontSize:13,color:"#1B4F8A",margin:"2px 0 8px",lineHeight:1.5}}>{a.texte}{a.image&&<img src={(process.env.PUBLIC_URL||"")+a.image} alt="" style={{display:"block",maxWidth:"100%",height:"auto",marginTop:8,borderRadius:6}}/>}</div>}
  </div>);
}

// Photo obligatoire de la fiche cheminée (PMV Rail) : « Prendre la photo » ; sans photo on ne passe pas à l'étape suivante,
// sauf « Photo impossible » avec une justification obligatoire.
function ChampPhotoRequise({c,v,onChange,etape,ficheId,cheminBase,photos=[],onPhotoAdded,onPhotoRemoved}){
  const [envoi,setEnvoi]=useState(false);const [erreur,setErreur]=useState("");const [apercu,setApercu]=useState(null);
  const [aSupprimer,setASupprimer]=useState(null);const [suppression,setSuppression]=useState(false);
  const slugC=slugCat(c.categorie);
  const siennes=photos.filter(p=>categorieDuChamp(c,p));
  const impossible=v[c.id]==="impossible";
  const requis=!!c.required;const ok=photoRequiseOk(c,v,photos);
  const justif=v[c.id+"__just"]||"";
  async function envoyer(file,decalage){
    const memeCat=photos.filter(p=>p.categorie_slug===slugC||(p.nom_fichier||"").startsWith(slugC+"_"));
    const dernier=memeCat.reduce((m,p)=>{const k=parseInt(((p.nom_fichier||"").match(/_(\d+)\.[^.]+$/)||[])[1],10);return isNaN(k)?m:Math.max(m,k);},0);
    const nomFichier=slugC+"_"+(Math.max(memeCat.length,dernier)+1+decalage)+(file.name.match(/\.[^.]+$/)?.[0]||".jpg");
    const path=cheminBase+"/"+nomFichier;
    await db.uploadPhoto(path,file);
    const donnees={fiche_id:ficheId||null,etape,categorie_slug:slugC,categorie_nom:c.categorie,nom_fichier:nomFichier,storage_path:path};
    if(ficheId){
      const rec=await db.post("fiche_photos",donnees);
      if(!(Array.isArray(rec)&&rec[0])){await db.deleteFile(path);throw new Error("La photo n'a pas pu être rattachée à la fiche.");}
    }
    onPhotoAdded({...donnees,url:db.photoUrl(path)});
  }
  async function choisir(fichiers){
    if(!fichiers.length)return;
    setEnvoi(true);setErreur("");
    try{for(let i=0;i<fichiers.length;i++)await envoyer(fichiers[i],i);}catch(err){setErreur("Erreur d'envoi : "+(err&&err.message?err.message:"connexion ?"));}
    setEnvoi(false);
  }
  async function confirmerSuppression(){
    const p=aSupprimer;if(!p)return;setSuppression(true);setErreur("");
    try{await supprimerPhotoEnBase(p,"fiche_photos",ficheId);if(onPhotoRemoved)onPhotoRemoved(p);if(apercu===p)setApercu(null);setASupprimer(null);}
    catch(err){setErreur("Erreur suppression : "+err.message);}
    setSuppression(false);
  }
  return(<div style={{marginBottom:12,border:"1.5px solid "+(ok?"#22863A":"#E2E6EA"),borderRadius:8,padding:"10px 12px",background:ok?"#F0FFF4":"#fff"}}>
    <label style={{...S.lbl,color:ok?"#22863A":(requis?"#D73A49":"#6B7280"),marginBottom:6}}>📷 {c.label}{requis&&<span style={{color:"#D73A49"}}> *</span>}{ok&&!impossible?" ✓":""}</label>
    {siennes.length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:8}}>{siennes.map(p=><div key={p.storage_path} onClick={()=>setApercu(p)} style={{cursor:"pointer",position:"relative"}}><CroixPhoto onClick={()=>setASupprimer(p)}/><img src={p.url} alt={c.label} style={{width:64,height:64,objectFit:"cover",borderRadius:5,border:"1.5px solid #E2E6EA",display:"block"}}/></div>)}</div>}
    <ConfirmerSuppressionPhoto photo={aSupprimer} occupe={suppression} onConfirmer={confirmerSuppression} onAnnuler={()=>setASupprimer(null)} styleBouton={S.p2} styleBoutonDanger={S.pDanger}/>
    {impossible
      ?<div>
        <div style={{background:"#FFF8E1",border:"1px solid #E8720C",borderRadius:6,padding:"7px 10px",fontSize:12,color:"#8A4B00",marginBottom:6}}>Photo impossible : expliquez pourquoi (obligatoire).</div>
        <ChampTexteDictee champId={c.id+"__just"} valeur={justif} onChange={onChange} erreur={!justif.trim()}/>
        {!justif.trim()&&<div style={{fontSize:10,color:"#D73A49",marginTop:2}}>Justification obligatoire</div>}
        <button type="button" onClick={()=>onChange(c.id,"")} style={{...S.p2,fontSize:12,padding:"6px 12px",marginTop:8}}>📷 Finalement, prendre la photo</button>
      </div>
      :<div style={{display:"flex",gap:12,flexWrap:"wrap",alignItems:"center"}}>
        <SourcesPhoto occupe={envoi} gros={!!c.libre} onFichiers={choisir} styleBouton={S.p2}/>
        {siennes.length===0&&<button type="button" onClick={()=>onChange(c.id,"impossible")} style={{background:"none",border:"none",padding:"8px 4px",fontSize:12,color:"#6B7280",textDecoration:"underline",cursor:"pointer"}}>Photo impossible ?</button>}
      </div>}
    {erreur&&<p style={{fontSize:11,color:"#D73A49",margin:"6px 0 0"}}>{erreur}</p>}
    {apercu&&<Visionneuse photos={siennes} index={Math.max(0,siennes.indexOf(apercu))} onIndex={k=>setApercu(siennes[k])} onFermer={()=>setApercu(null)}/>}
  </div>);
}

function UnChamp({c,v,onChange,techs,clients,onAddClient,ficheId,cheminBase,photos=[],onPhotoAdded,onPhotoRemoved,etape}){
  if(!champVisible(c,v))return null;
  if(c.type==="conseil")return <div style={{background:"#FFF8E1",border:"1px solid #E8720C",borderRadius:8,padding:"10px 12px",fontSize:13,color:"#8A4B00",marginBottom:12,lineHeight:1.5}}>💡 {typeof c.texte==="function"?c.texte(v):c.texte}</div>;
  if(c.type==="titre")return <p style={{fontSize:13,fontWeight:700,color:"#1B4F8A",margin:"16px 0 8px",paddingBottom:4,borderBottom:"1px solid #E2E6EA"}}>{c.label}</p>;
  if(c.type==="illustration")return <figure style={{margin:"0 0 12px",textAlign:"center"}}><img src={(process.env.PUBLIC_URL||"")+c.src} alt={c.legende||""} style={{width:"100%",maxWidth:c.largeur||360,height:"auto",border:"1px solid #E2E6EA",borderRadius:6,background:"#fff"}}/>{c.legende&&<figcaption style={{fontSize:11,color:"#6B7280",marginTop:4}}>{c.legende}</figcaption>}</figure>;
  if(c.type==="verdict"){const r=c.verdict(v);const col=r.ok===true?"#22863A":r.ok===false?"#D73A49":"#6B7280";return <div style={{marginBottom:12}}><label style={S.lbl}>{c.label}</label><div style={{padding:"7px 9px",borderRadius:6,border:"1.5px solid "+col,background:r.ok===true?"#F0FFF4":r.ok===false?"#FFF5F5":"#F8F9FA",color:col,fontSize:13,fontWeight:700}}>{r.texte}</div></div>;}
  if(c.type==="fait"){const requisF=estRequis(c,v);const coche=!!v[c.id];return <div style={{marginBottom:10}}><label style={{display:"flex",alignItems:"flex-start",gap:10,fontSize:13,cursor:"pointer",padding:"9px 10px",minHeight:44,borderRadius:8,border:"1.5px solid "+(coche?"#22863A":"#D1D5DB"),background:coche?"#F0FFF4":"#fff",color:coche||!requisF?"#1A1A2E":"#D73A49"}}><input type="checkbox" checked={coche} onChange={e=>onChange(c.id,e.target.checked?"Oui":"")} style={{width:20,height:20,marginTop:0,flexShrink:0,accentColor:"#22863A"}}/><span>{c.label}{requisF&&<span style={{color:"#D73A49"}}> *</span>}</span></label></div>;}
  if(c.type==="photo_requise")return <ChampPhotoRequise c={c} v={v} onChange={onChange} etape={etape} ficheId={ficheId} cheminBase={cheminBase} photos={photos} onPhotoAdded={onPhotoAdded} onPhotoRemoved={onPhotoRemoved}/>;
  const requis=estRequis(c,v);const val=v[c.id]||"";const manqueOr=c.orRequiredWith&&!val&&!v[c.orRequiredWith];const manque=(requis&&!val)||manqueOr;const alerteSeuil=messageSeuil(c,val); // seuil posé par la Maintenance (seuils.js) : case en rouge + message, rien n'est bloqué
  const libelle=(c.id==="de"&&!c.prefixe)?c.label.replace(/\bDE\b/,prefixeNumero(v.client)):c.label;
  const lbl=<label style={{...S.lbl,color:manque?"#D73A49":"#6B7280"}}>{libelle}{(requis||c.orRequiredWith)&&<span style={{color:"#D73A49"}}> *</span>}{c.unite&&!c.unitesChoix&&<span style={{color:"#9CA3AF",fontWeight:400,textTransform:"none"}}> ({c.unite})</span>}{c.note&&<span style={{color:"#9CA3AF",fontWeight:400,textTransform:"none",fontSize:10}}> — {c.note}</span>}</label>;
  let ctrl;
  if(c.type==="contact")ctrl=<ChampContact valeur={val} onChange={onChange} champ={c} v={v}/>;
  else if(c.type==="client")ctrl=<ChampClient valeur={val} onChange={nv=>onChange(c.id,nv)} clients={clients} onAddClient={onAddClient}/>;
  else if(c.type==="technicien")ctrl=<ChampTechnicienAuto valeur={val} onChange={nv=>onChange(c.id,nv)} techs={techs}/>;
  else if(c.type==="roulement")ctrl=<ChampRoulement valeur={val} onChange={nv=>onChange(c.id,nv)}/>;
  else if(c.type==="ohm")ctrl=<ChampOhm champId={c.id} valeur={val} onChange={onChange}/>;
  else if(c.type==="joints")ctrl=<ChampJoints champId={c.id} valeur={val} onChange={onChange}/>;
  else if(c.type==="roulements_liste")ctrl=<ChampRoulementsListe champId={c.id} valeur={val} onChange={onChange}/>;
  else if(c.type==="photo_skf")ctrl=<BoutonPhotoSkf categorie={c.categorie} ficheId={ficheId} cheminBase={cheminBase} photos={photos} onPhotoAdded={onPhotoAdded}/>;
  else if(c.type==="garniture_mobile")ctrl=<ChampGarnitureMobile valeur={val} onChange={nv=>onChange(c.id,nv)}/>;
  else if(c.type==="garniture_fixe")ctrl=<ChampGarnitureFixe valeur={val} onChange={nv=>onChange(c.id,nv)}/>;
  else if(c.type==="calcul"){
    const [a,b]=c.calcul.split("-");
    const va=parseFloat(v[a]||0);const vb=parseFloat(v[b]||0);
    const res=isNaN(va)||isNaN(vb)?"—":(va-vb).toFixed(2)+" "+(c.unite||"");
    ctrl=<div style={{padding:"7px 9px",borderRadius:6,border:"1.5px solid #E2E6EA",background:"#F8F9FA",fontSize:13,fontWeight:600,color:"#1B4F8A"}}>{res}</div>;
  }
  else if(c.type==="select"){const isAutre=val&&!c.options.includes(val)&&c.autreTexte;ctrl=<div style={{display:"flex",flexDirection:"column",gap:5}}><select value={isAutre?"Autre":(val||"")} onChange={e=>{if(e.target.value==="Autre")onChange(c.id,"Autre:");else onChange(c.id,e.target.value);}} style={S.sel}><option value="">— Sélectionner</option>{c.options.map(o=><option key={o}>{o}</option>)}</select>{(isAutre||val?.startsWith("Autre:"))&&c.autreTexte&&<input type="text" placeholder="Préciser..." value={val?.replace("Autre:","")||""} onChange={e=>onChange(c.id,"Autre:"+e.target.value)} style={S.inp}/>}</div>;}
  else if(c.type==="mesure"){
    // vibrations : au-dessus de 3 mm/s, ou de la limite de Ge du roulement, la case passe en rouge avec un message (vibrations.js) ; rien n'est bloqué
    const vib=controleVibration(c.id,val,v);const hors=!!vib&&!vib.ok;
    ctrl=<div><div style={{display:"flex",alignItems:"center",gap:6}}><input type="number" value={val||""} onChange={e=>onChange(c.id,e.target.value)} style={alerteSeuil||hors?{...S.inpErr,flex:1}:{...S.inp,flex:1}} placeholder="—"/>{c.unite&&<span style={{fontSize:12,color:"#6B7280",whiteSpace:"nowrap"}}>{c.unite}</span>}</div>{alerteSeuil&&<div style={S.alert} role="alert">⚠ {alerteSeuil}</div>}{hors&&<div style={S.alert} role="alert">⚠ {vib.message}</div>}</div>;
  }
  else if(c.type==="choix")ctrl=<div style={{display:"flex",gap:16,flexWrap:"wrap"}}>{c.options.map(opt=><label key={opt} style={{display:"flex",alignItems:"center",gap:5,fontSize:13,cursor:"pointer"}}><input type="radio" checked={val===opt} onChange={()=>onChange(c.id,opt)}/> {opt}</label>)}</div>;
  else if(c.type==="oui_non")ctrl=<div style={{display:"flex",gap:16}}>{["Oui","Non"].map(opt=><label key={opt} style={{display:"flex",alignItems:"center",gap:5,fontSize:13,cursor:"pointer"}}><input type="radio" checked={val===opt} onChange={()=>onChange(c.id,opt)}/> {opt}</label>)}</div>;
  else if(c.type==="date")ctrl=<input type="date" value={val} onChange={e=>onChange(c.id,e.target.value)} style={S.inp}/>;
  else if(c.type==="number"){
    // portées de flasque / d'arbre hors tolérance (tolerances.js) : case en rouge et message
    const tol=controlePortee(c.id,val);const horsTol=!!tol&&tol.hors;
    ctrl=<div><div style={{display:"flex",alignItems:"center",gap:6}}><input type="number" value={val} onChange={e=>onChange(c.id,e.target.value)} style={alerteSeuil||horsTol?{...S.inpErr,flex:1}:{...S.inp,flex:1}} placeholder="—"/>{c.unite&&<span style={{fontSize:12,color:"#6B7280",whiteSpace:"nowrap"}}>{c.unite}</span>}</div>{alerteSeuil&&<div style={S.alert} role="alert">⚠ {alerteSeuil}</div>}{horsTol&&<div style={S.alert} role="alert">⚠ {tol.message}</div>}</div>;
  }
  else if(c.unitesChoix)ctrl=<div style={{display:"flex",alignItems:"center",gap:6}}><input type="text" value={val} onChange={e=>onChange(c.id,e.target.value)} style={{...(manque?S.inpErr:S.inp),flex:1,minWidth:0}} placeholder="—"/><select value={v[c.id+"__unite"]||c.unite} onChange={e=>onChange(c.id+"__unite",e.target.value)} style={{...S.sel,width:76,flexShrink:0}} aria-label={"Unité — "+c.label}>{c.unitesChoix.map(u=><option key={u} value={u}>{u}</option>)}</select></div>;
  else if(c.dictee)ctrl=<ChampTexteDictee champId={c.id} valeur={val} onChange={onChange} erreur={manque}/>;
  else ctrl=<input type="text" value={val} onChange={e=>onChange(c.id,e.target.value)} onBlur={c.id==="de"?()=>{const n=normaliserNumero(val,v.client,c.prefixe);if(n!==val)onChange(c.id,n);}:undefined} style={manque?S.inpErr:S.inp} placeholder="—"/>;
  return <div style={{marginBottom:12}}>{c.aide?<EnteteAide lbl={lbl} aide={c.aide}/>:lbl}{ctrl}{manque&&<div style={{fontSize:10,color:"#D73A49",marginTop:2}}>{manqueOr?"L'un des deux — "+c.label+" ou "+(c.orRequiredLabel||"l'autre champ")+" — est obligatoire":"Champ obligatoire"}</div>}</div>;
}

// Cases libres : « ➕ Ajouter une case libre » demande un nom (une marque, une particularité…) puis offre un champ de texte libre dans l'étape.
// Rangées dans un seul champ « cases_libres » (JSON : id, étape, nom, valeur) ; seules celles qui ont une valeur figurent dans l'aperçu et le PDF.
function lireCasesLibres(v){try{const a=JSON.parse(v.cases_libres||"[]");return Array.isArray(a)?a:[];}catch(e){return [];}}
function CasesLibres({etape,v,onChange}){
  const toutes=lireCasesLibres(v);
  const [ajout,setAjout]=useState(false);
  const [nom,setNom]=useState("");
  const enregistrer=liste=>onChange("cases_libres",JSON.stringify(liste));
  const ici=toutes.filter(c=>c.etape===etape);
  function ajouter(){
    const n=nom.trim();if(!n)return;
    enregistrer([...toutes,{id:"l"+Date.now().toString(36)+Math.random().toString(36).slice(2,5),etape,nom:n,valeur:""}]);
    setNom("");setAjout(false);
  }
  return(<div style={{marginBottom:12}}>
    {ici.map(c=><div key={c.id} style={{marginBottom:12}}>
      <label style={{...S.lbl,display:"flex",justifyContent:"space-between",gap:8}}><span>{c.nom} <span style={{color:"#9CA3AF",fontWeight:400,textTransform:"none"}}>(case libre)</span></span><span role="button" tabIndex={0} onClick={()=>enregistrer(toutes.filter(x=>x.id!==c.id))} style={{color:"#D73A49",cursor:"pointer",textTransform:"none",fontWeight:600}}>✕ retirer</span></label>
      <ChampTexteDictee champId={c.id} valeur={c.valeur} onChange={(id,val)=>enregistrer(toutes.map(x=>x.id===c.id?{...x,valeur:val}:x))} erreur={false}/>
    </div>)}
    {ajout
      ?<div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
        <input type="text" autoFocus value={nom} onChange={e=>setNom(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();ajouter();}}} placeholder="Nom de la case (ex : marque du capteur)" style={{...S.inp,flex:"1 1 200px"}}/>
        <button type="button" onClick={ajouter} disabled={!nom.trim()} style={{...S.p1,fontSize:12,padding:"7px 14px",opacity:nom.trim()?1:0.5}}>Ajouter</button>
        <button type="button" onClick={()=>{setAjout(false);setNom("");}} style={{...S.p2,fontSize:12,padding:"6px 12px"}}>Annuler</button>
      </div>
      :<button type="button" onClick={()=>setAjout(true)} style={{...S.p2,fontSize:12,padding:"6px 12px",color:"#22863A",borderColor:"#22863A"}}>➕ Ajouter une case libre</button>}
  </div>);
}

// Champs larges : ils prennent toute la ligne de la grille (ordinateur) ; les autres sont des cases de même largeur
const CHAMPS_PLEINE_LIGNE=["titre","conseil","illustration","verdict","fait","photo_requise","photo_skf","joints","materiel_liste","technicien","techniciens_multi","contact","case_atelier","tags","textarea"];
const pleineLigne=cc=>!!cc.ligne||CHAMPS_PLEINE_LIGNE.includes(cc.type)||(cc.type==="text"&&!!cc.dictee);
// Commentaires (texte avec dictée vocale : « Travaux conseillé/à effectuer », « Travaux effectué », « Conclusion »…) : toute la largeur de la grille, sans la limite de 1000 px des autres champs larges (demande du 29/10/2026)
const commentaire=cc=>(cc.type==="text"&&!!cc.dictee)||cc.type==="textarea";
// Trame d'une fiche sur ordinateur (≥ 1000 px) : une grille de cases TOUTES de même largeur (2 colonnes, 4 à partir de 1500 px), remplie de gauche à droite
// puis de haut en bas dans l'ordre de la fiche. Un groupe de champs liés (isolement + DAR, flasque + arbre…) reste sur la même ligne : s'il ne tient pas
// dans ce qui reste de la ligne, on passe à la suivante (la fin de ligne reste vide). Les champs larges prennent la ligne entière.
// « placer(c) » reçoit un champ ; « vide() » complète la ligne en cours avec des cases vides.
// sp (facultatif) : sous-parties de l'étape (sousParties.js) ; sp.actif = la case « Cette partie n'est pas réalisable » est proposée (pas à l'étape 1)
function trameFiche(champs,v,cols,rendre,sp){
  const cases=[];let col=0;const vus=new Set();let dernierTitre=false,interCourant="";
  const vide=()=>{if(col===0)return;while(col<cols){cases.push(<div key={"vide-"+cases.length} aria-hidden="true"/>);col++;}col=0;};
  const placer=m=>{
    if(pleineLigne(m)){vide();cases.push(<div key={m.id} style={{gridColumn:"1 / -1",minWidth:0,maxWidth:m.type==="titre"||commentaire(m)?undefined:1000}}>{rendre(m)}</div>);col=0;}
    else{cases.push(<div key={m.id} style={{minWidth:0}}>{rendre(m)}</div>);col=(col+1)%cols;}
  };
  const controle=s=>{vide();cases.push(<div key={"nr-"+s.cle} style={{gridColumn:"1 / -1",minWidth:0}}><ControleSousPartie s={s} v={v} onChange={sp.onChange}/></div>);};
  for(let i=0;i<champs.length;i++){
    const c=champs[i];
    if(vus.has(c.id))continue;
    if(!champVisible(c,v)){vus.add(c.id);continue;}
    const membres=c.groupe?champs.filter(cc=>cc.groupe===c.groupe&&champVisible(cc,v)):[c];
    membres.forEach(m=>vus.add(m.id));
    const sec=sp&&sp.actif?sp.parDebut[c.id]:null;
    const inter=INTERTITRES_TRAME[c.id];
    // intertitre : mêmes règles qu'avant (sp.parDebut les reprend : pas d'intertitre en tête d'étape ni juste après un champ « titre »)
    // le même intertitre n'est pas répété (ex. « Moteur » porté par la case « sans moteur » puis par la marque)
    const repete=!(sp&&sp.actif)&&inter===interCourant;if(inter&&!dernierTitre&&cases.length>0)interCourant=inter;
    if(sp&&sp.actif?(sec&&!sec.estTitre):(inter&&!repete&&!dernierTitre&&cases.length>0)){vide();cases.push(<p key={"it-"+c.id} style={{gridColumn:"1 / -1",fontSize:13,fontWeight:700,color:"#1B4F8A",margin:"14px 0 8px",paddingBottom:4,borderBottom:"1px solid #E2E6EA"}}>{inter}</p>);}
    if(sec&&!sec.estTitre)controle(sec);
    dernierTitre=c.type==="titre";
    const aPlacer=sp&&sp.actif?membres.filter(m=>!sp.nrIds.has(m.id)):membres; // les champs d'une sous-partie non réalisable ne sont pas affichés
    if(aPlacer.length>1&&aPlacer.length<=cols&&!aPlacer.some(pleineLigne)&&col+aPlacer.length>cols)vide();
    aPlacer.forEach(placer);
    if(sec&&sec.estTitre)controle(sec);
  }
  vide();
  return {cases,vide};
}
function RenduChamps({nom,v,onChange,techs,clients,onAddClient,ficheId,cheminBase,categories,photos=[],onPhotoAdded,onPhotoRemoved,champsSource,sousPartiesNR}){
  const width=useWidth();const champs=(champsSource||CHAMPS)[nom]||[];const rendus=[];const vus=new Set();
  const un=cc=><UnChamp key={cc.id} c={cc} v={v} onChange={onChange} techs={techs} clients={clients} onAddClient={onAddClient} ficheId={ficheId} cheminBase={cheminBase} photos={photos} onPhotoAdded={onPhotoAdded} onPhotoRemoved={onPhotoRemoved} etape={nom}/>;
  // sous-parties de l'étape (intertitres) : chacune peut être « non réalisable » (sousPartiesNR : toutes les étapes sauf la première)
  const sp=sousParties(nom,champs,v,c=>champVisible(c,v));sp.actif=!!sousPartiesNR;sp.onChange=onChange;
  // les photos obligatoires (champs « photo_requise ») s'affichent dans leur champ : on ne les répète pas dans « Photos — étape »
  const catsRequises=new Set(champs.filter(c=>c.type==="photo_requise").flatMap(c=>[c.categorie,...(c.anciennesCategories||[])]));
  const pied=[<CasesLibres key="libres" etape={nom} v={v} onChange={onChange}/>,<SectionPhotos key="photos" etape={nom} ficheId={ficheId} cheminBase={cheminBase} categories={categories} photos={photos.filter(p=>p.etape===nom&&!catsRequises.has(p.categorie_nom))} toutes={photos} onPhotoAdded={p=>onPhotoAdded({...p,etape:nom})} onPhotoRemoved={onPhotoRemoved}/>];
  if(width>=1000){
    const cols=width>=1500?4:2;
    const {cases}=trameFiche(champs,v,cols,un,sp);
    return <><div style={{display:"grid",gridTemplateColumns:"repeat("+cols+",minmax(0,1fr))",columnGap:24,alignItems:"start"}}>{cases}</div>{pied}</>;
  }
  for(let i=0;i<champs.length;i++){
    const c=champs[i];if(vus.has(c.id))continue;if(!champVisible(c,v)){vus.add(c.id);continue;}
    const sec=sp.actif?sp.parDebut[c.id]:null;
    // tablette et téléphone : l'intertitre (absent jusqu'ici) s'affiche pour porter la case « non réalisable »
    if(sec&&!sec.estTitre)rendus.push(<div key={"it-"+sec.cle}><p style={{fontSize:13,fontWeight:700,color:"#1B4F8A",margin:"14px 0 6px",paddingBottom:4,borderBottom:"1px solid #E2E6EA"}}>{sec.titre}</p><ControleSousPartie s={sec} v={v} onChange={onChange}/></div>);
    if(c.groupe){
      const tous=champs.filter(cc=>cc.groupe===c.groupe&&champVisible(cc,v));tous.forEach(cc=>vus.add(cc.id));
      const grp=sp.actif?tous.filter(cc=>!sp.nrIds.has(cc.id)):tous;
      if(grp.length){const nCols=grilleCols(grp.length===3?3:2,width);rendus.push(<div key={c.groupe} style={{display:"grid",gridTemplateColumns:"repeat("+nCols+",1fr)",gap:8,marginBottom:4}}>{grp.map(un)}</div>);}
    }else{vus.add(c.id);if(!(sp.actif&&sp.nrIds.has(c.id)))rendus.push(un(c));}
    if(sec&&sec.estTitre)rendus.push(<ControleSousPartie key={"nr-"+sec.cle} s={sec} v={v} onChange={onChange}/>);
  }
  return <>{rendus}{pied}</>;
}

// Case « Cette partie n'est pas réalisable » d'une sous-partie + justification obligatoire (demande du 28/10/2026 ; sousParties.js)
function ControleSousPartie({s,v,onChange}){
  const j=cleSousPartieJust(s.cle),manque=s.nr&&!s.justification;
  return(<div style={{margin:"2px 0 10px"}}>
    <label style={{display:"inline-flex",gap:8,alignItems:"center",fontSize:12,color:s.nr?"#B45309":"#6B7280",fontWeight:s.nr?700:500,cursor:"pointer"}}><input type="checkbox" checked={!!s.nr} onChange={e=>onChange(s.cle,e.target.checked?"Oui":"")}/> Cette partie n'est pas réalisable</label>
    {s.nr&&<div style={{marginTop:6}}><label style={{...S.lbl,color:manque?"#D73A49":"#6B7280"}}>Justification — pourquoi « {s.titre} » n'est pas réalisable<span style={{color:"#D73A49"}}> *</span></label><ChampTexteDictee champId={j} valeur={v[j]} onChange={onChange} erreur={manque}/></div>}
  </div>);
}

// Case « Étape non réalisable » + justification obligatoire (étape en cours ou déjà validée)
function BlocNonRealisable({nom,v,nr,onNR,onChange}){
  const manque=!String(v[cleNrJust(nom)]||"").trim();
  return(<>
    <div style={S.nr} onClick={onNR}><input type="checkbox" checked={nr} onChange={onNR} onClick={e=>e.stopPropagation()}/><div><span style={{fontSize:13,fontWeight:600}}>Étape non réalisable</span><p style={{fontSize:11,color:"#9CA3AF",margin:"1px 0 0"}}>Si coché : les champs disparaissent de l'aperçu et une justification est obligatoire</p></div></div>
    {nr&&<div style={{marginBottom:14}}><label style={{...S.lbl,color:manque?"#D73A49":"#6B7280"}}>Justification — pourquoi l'étape n'est pas réalisable<span style={{color:"#D73A49"}}> *</span></label><ChampTexteDictee champId={cleNrJust(nom)} valeur={v[cleNrJust(nom)]} onChange={onChange} erreur={manque}/></div>}
  </>);
}

function SectionEtape({nom,idx,total,actif,pret,validees,v,nr,onChange,onNR,onPageDeGarde,onValider,onSauvegarder,onEnregistrerEtape,onAutoSaveChamp,sessionTech,techs,clients,onAddClient,saving,ficheId,cheminBase,categories,photos,onPhotoAdded,onPhotoRemoved,champsSource}){
  // Les étapes se remplissent dans n'importe quel ordre une fois l'Entrée validée (deux techniciens peuvent travailler chacun sur la sienne) : seules celles d'après l'Entrée restent verrouillées tant qu'elle ne l'est pas.
  // « pret » : les valeurs de la fiche sont chargées (sinon la liste des étapes n'est pas encore la bonne et l'étape à faire n'est pas encore connue)
  const [ouvert,setOuvert]=useState(false);const [deplie,setDeplie]=useState(idx===actif&&pret!==false);const estAct=idx===actif,estVal=validees.includes(idx),estLock=idx>0&&!(validees.includes(0)||actif>0);const cs2=champsSource||CHAMPS;const ok=etapeOk(nom,v,nr,cs2,photos,estVal);const techEtape=(cs2[nom]||[]).filter(c=>c.type==="technicien").map(c=>v[c.id]||"—")[0]||"—";const nbPhotos=photos.filter(p=>p.etape===nom).length;
  useEffect(()=>{if(idx===actif&&pret!==false)setDeplie(true);},[actif,idx,pret]); // l'étape qui devient la première à faire s'ouvre toute seule
  function resume(){if(v[cleNr(nom)]==="Oui")return "Non réalisable — "+(v[cleNrJust(nom)]||"justification manquante");return(cs2[nom]||[]).filter(c=>c.type!=="technicien"&&champVisible(c,v)&&v[c.id]).slice(0,3).map(c=>`${c.label}: ${v[c.id]}${(c.unitesChoix&&v[c.id+"__unite"])||c.unite?" "+((c.unitesChoix&&v[c.id+"__unite"])||c.unite):""}`).join(" · ");}
  const champsEtape=<RenduChamps nom={nom} v={v} onChange={onChange} techs={techs} clients={clients} onAddClient={onAddClient} ficheId={ficheId} cheminBase={cheminBase} categories={categories} photos={photos} onPhotoAdded={onPhotoAdded} onPhotoRemoved={onPhotoRemoved} champsSource={cs2} sousPartiesNR={idx>0}/>;
  if(estLock)return<div style={S.cLock}><div style={{display:"flex",alignItems:"center",gap:10}}><span>🔒</span><span style={{fontSize:14,color:"#9CA3AF"}}>{idx+1}. {nom}</span></div></div>;
  // étape validée : repliée avec son ✅ ; la dernière étape reste « active » une fois validée (il n'y a pas de suivante), elle se replie quand même
  if(estVal&&(!estAct||idx===(total||ETAPES.length)-1))return(<div style={S.cDone}><div onClick={()=>setOuvert(!ouvert)} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"11px 16px",cursor:"pointer",background:ouvert?"#F0FFF4":"#fff"}}><div style={{display:"flex",alignItems:"center",gap:10}}><span>{nr?"⚠️":"✅"}</span><div><span style={{fontSize:14,fontWeight:600}}>{idx+1}. {nom}</span><span style={{fontSize:12,color:"#9CA3AF",marginLeft:8}}>— {techEtape}{nbPhotos>0?" · 📷 "+nbPhotos:""}</span>{nr&&<span style={{fontSize:12,color:"#E8720C",fontWeight:600,marginLeft:8}}>· non réalisable</span>}</div></div><span style={{display:"flex",alignItems:"center",gap:10}}>{onPageDeGarde&&<button type="button" onClick={e=>{e.stopPropagation();onPageDeGarde();}} style={{...S.p2,fontSize:11,padding:"4px 10px"}}>🖨 Page de garde</button>}<span style={{fontSize:12,color:"#6B7280"}}>{ouvert?"▲":"▼"}</span></span></div>{ouvert?(<div style={{padding:"14px 16px",borderTop:"1px solid #E2E6EA"}}><div style={S.info}>✏️ Modifiez puis enregistrez : la modification est tracée dans l'historique.</div>{idx!==0&&<BlocNonRealisable nom={nom} v={v} nr={nr} onNR={onNR} onChange={onChange}/>}<div style={{opacity:nr?0.4:1,pointerEvents:nr?"none":"auto"}}>{champsEtape}</div>{!ok&&<div style={{...S.alert,marginBottom:10}}>⚠ {nr?"Indiquez la justification (obligatoire).":"Des champs obligatoires (*) sont manquants."}</div>}<button onClick={onEnregistrerEtape} disabled={saving||!ok} style={{...S.p1,marginTop:8,width:"100%",justifyContent:"center",opacity:(saving||!ok)?0.5:1}}>{saving?"💾 ...":"💾 Enregistrer cette étape"}</button></div>):<div style={{padding:"3px 16px 10px",fontSize:12,color:"#6B7280"}}>{resume()}</div>}</div>);
  // étape pas encore validée : repliable, avec son état (gris « À faire », rouge ❌ « Incomplète », bleu « Prête à valider ») ; la première étape à faire est dépliée d'office
  const etat=!etapeEntamee(nom,v,nr,cs2,photos)?"afaire":ok?"prete":"incomplete";const et=ETATS_ETAPE[etat];
  return(<div style={{...S.cAct,border:"2px solid "+et.bord,padding:0,overflow:"hidden"}}>
    <div onClick={()=>setDeplie(!deplie)} style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:"6px 10px",padding:"13px 16px",cursor:"pointer",background:deplie?"#fff":et.fond}}>
      <div style={{display:"flex",alignItems:"center",gap:10,minWidth:0,flex:"1 1 170px"}}><span style={{fontSize:16,color:et.coul,flexShrink:0}}>{et.ico}</span><span style={{fontSize:deplie?16:14,fontWeight:700,minWidth:0}}>{idx+1}. {nom}</span></div>
      <span style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}><span style={{fontSize:11,fontWeight:700,padding:"2px 9px",borderRadius:20,background:et.fond,color:et.coul,border:"1px solid "+et.bord,whiteSpace:"nowrap"}}>{et.lib}</span><span style={{fontSize:12,color:"#6B7280"}}>{deplie?"▲":"▼"}</span></span>
    </div>
    {!deplie&&<div style={{padding:"0 16px 11px",fontSize:12,color:etat==="incomplete"?"#B42318":"#6B7280"}}>{etat==="afaire"?"Pas encore commencée":etat==="incomplete"?"⚠ "+(nr?"Justification manquante":"Champs obligatoires manquants"):resume()}</div>}
    {deplie&&<div style={{padding:"4px 20px 16px"}}>
      <div style={S.tech}><span>👤</span><span style={{fontSize:13,color:"#1B4F8A"}}>Session : <strong>{sessionTech}</strong></span></div>
      {idx!==0&&<BlocNonRealisable nom={nom} v={v} nr={nr} onNR={onNR} onChange={onChange}/>}
      <div style={{opacity:nr?0.4:1,pointerEvents:nr?"none":"auto"}}>{champsEtape}</div>
      {!ok&&<div style={{...S.alert,marginBottom:10}}>⚠ {nr?"Indiquez la justification (obligatoire).":"Des champs obligatoires (*) sont manquants."}</div>}
      <button onClick={onSauvegarder} disabled={saving} style={{...S.p2,marginTop:8,width:"100%",justifyContent:"center",opacity:saving?0.5:1}}>{saving?"💾 ...":"💾 Enregistrer"}</button>
      {ok&&<button style={{...S.p1,width:"100%",justifyContent:"center",opacity:saving?0.5:1,marginTop:8}} disabled={saving} onClick={onValider}>{saving?"...":estAct?"✓ Valider et continuer →":"✓ Valider cette étape"}</button>}
      {onPageDeGarde&&<button type="button" style={{...S.p2,width:"100%",justifyContent:"center",marginTop:8}} onClick={onPageDeGarde}>🖨 Imprimer la page de garde (dossier papier)</button>}
      {!ok&&<div style={{...S.alert,marginBottom:0,marginTop:8}}>⚠ {nr?"Renseignez la justification pour continuer":"Remplissez les champs obligatoires (*) pour continuer"}</div>}
    </div>}
  </div>);
}

function ModalIdent({techs,onConfirm}){
  const [t,setT]=useState("");
  return(<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200}}><div style={{background:"#fff",borderRadius:14,padding:"32px 28px",width:340,boxShadow:"0 8px 40px rgba(0,0,0,0.2)"}}><div style={{textAlign:"center",marginBottom:20}}><div style={{fontSize:36,marginBottom:8}}>🏷️</div><p style={{fontSize:17,fontWeight:700,margin:0}}>Qui ouvre cette fiche ?</p><p style={{fontSize:13,color:"#6B7280",margin:"4px 0 0"}}>Votre identité sera tracée pour cette session.</p></div><select value={t} onChange={e=>setT(e.target.value)} style={{...S.sel,marginBottom:16}}><option value="">— Sélectionner</option>{techs.map(x=><option key={x}>{x}</option>)}</select><button style={{...S.p1,width:"100%",justifyContent:"center",opacity:t?1:0.5}} disabled={!t} onClick={()=>onConfirm(t)}>Ouvrir la fiche</button></div></div>);
}

function SelecteurStatut({statutId,onChange}){
  const st=statutInfo(statutId||"A_demonter");
  return(<select value={statutId||"A_demonter"} onChange={e=>onChange(e.target.value)} style={{padding:"4px 10px",borderRadius:20,border:"1.5px solid "+st.color,fontSize:12,fontWeight:600,color:st.color,background:st.bg,cursor:"pointer"}}>{STATUTS_CHANTIER.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select>);
}

// ─── SECTION MATÉRIEL À COMMANDER (fin de fiche) ────────────────────────
function SectionCommandesLiees({de,onOuvrirCommandes}){
  const [commandes,setCommandes]=useState([]);
  const [charge,setCharge]=useState(false);

  useEffect(()=>{
    if(!de){setCommandes([]);setCharge(true);return;}
    let annule=false;
    db.get("commandes_fournisseurs","?numero_chantier=eq."+encodeURIComponent(de)).then(rows=>{
      if(annule)return;
      setCommandes(Array.isArray(rows)?rows:[]);
      setCharge(true);
    }).catch(()=>{if(!annule)setCharge(true);});
    return()=>{annule=true;};
  },[de]);

  if(!charge||commandes.length===0)return null;

  return(<div style={{...S.card,border:"1px solid #1B4F8A",marginTop:8}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10,flexWrap:"wrap",gap:8}}>
      <p style={{fontSize:14,fontWeight:700,margin:0}}>📦 Commandes liées à ce N° DE</p>
      <span style={{background:"#EEF4FF",color:"#1B4F8A",fontSize:12,padding:"3px 10px",borderRadius:20,fontWeight:600}}>{commandes.length}</span>
    </div>
    {commandes.map(c=>{
      const st=statutCommande(rowToCommande(c));
      return(<div key={c.id} style={{background:"#F8F9FA",border:"1px solid #E2E6EA",borderRadius:6,padding:"8px 10px",marginBottom:6,fontSize:12}}>
        <span style={{display:"inline-block",padding:"2px 8px",borderRadius:20,fontSize:10,fontWeight:700,color:st.color,background:st.bg,marginRight:6}}>● {st.label}</span>
        <strong>{c.fournisseur||"—"}</strong> — Cmd {c.numero_commande||"—"}
        {c.montant_ht&&<span style={{color:"#6B7280"}}> · {fmtMontant(c.montant_ht)}</span>}
      </div>);
    })}
    <button onClick={onOuvrirCommandes} style={{...S.p2,fontSize:12,padding:"6px 14px",width:"100%",marginTop:4}}>📦 Voir dans le suivi des commandes →</button>
  </div>);
}

// Chaque pièce de la fiche : prise du stock (pour information, la douchette compte), à commander (demande envoyée à l'administrateur), déjà commandée (attendue)
// ou ignorée. Les choix s'enregistrent tout de suite, et la liste est à confirmer à la validation d'une étape (demande du 24/12/2026).
const ETATS_PIECE=[
  {id:"stock",lib:"Pris du stock",couleur:"#22863A",fond:"#F0FFF4"},
  {id:"nonrenouv",lib:"Pris, ne pas renouveler",couleur:"#0F766E",fond:"#F0FDFA"},
  {id:"commander",lib:"À commander",couleur:"#E8720C",fond:"#FFF8E1"},
  {id:"deja",lib:"Déjà commandé",couleur:"#1B4F8A",fond:"#EEF4FF"},
  {id:"ignorer",lib:"Ignorer",couleur:"#6B7280",fond:"#F3F4F6"},
];
const jourMois=iso=>{const d=new Date(iso);return isNaN(d.getTime())?"":d.toLocaleDateString("fr-FR",{day:"2-digit",month:"2-digit"});};

// qui demande : la personne de la session de la fiche, sinon la personne connectée
const auteurPieces=(qui,moi)=>(qui&&qui!=="—"?qui:null)||(moi?(moi.initiales||nomCourt(moi)):null);
// Sous une pièce « prise du stock » : ce qu'il y a en rayon et, si le stock est en service, le rappel de la scanner
// (la fiche ne change plus le stock, seule la douchette le fait : demande du 28/12/2026). avantChoix : seulement ce qu'il y a en rayon.
const rayonDe=a=>"Stock "+libelleGroupe(a," + ")+" : "+(a.deuxStocks?"boîte "+a.qteBoite+" · étagère "+a.qteEtagere:qteEff(a)+" en rayon")+".";
function InfoStockPiece({p,stock,avantChoix}){
  const note={fontSize:11,color:"#6B7280",marginTop:6};
  const a=stock&&stock.ok?trouverArticle(stock.articles,p.reference):null;
  if(avantChoix)return a?<div style={note}>{rayonDe(a)}</div>:null;
  if(!stock)return <div style={{...note,color:"#9CA3AF"}}>Lecture du stock…</div>;
  if(!stock.ok)return <div style={note}>Le stock n'est pas disponible pour l'instant : simple information.</div>;
  if(!a)return <div style={note}>Cette pièce n'est pas dans le stock suivi : simple information.</div>;
  const rayon=rayonDe(a);
  if(stockEnPause())return <div style={note}>{rayon} Le stock est en pause.</div>;
  return(<div style={{marginTop:6,fontSize:12}}>
    <div style={{background:"#FFF8E1",border:"1px solid #E8720C",borderRadius:6,padding:"5px 8px",color:"#8A4B00",fontWeight:600}}>📟 Scannez la pièce à la douchette : la fiche ne change pas le stock.</div>
    <div style={note}>{rayon}</div>
  </div>);
}

function BoutonsEtat({designation,etat,onChoisir,bloque}){
  return(<div role="group" aria-label={"Que faire de "+designation} style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:6}}>
    {ETATS_PIECE.map(x=><button type="button" key={x.id} disabled={bloque} aria-pressed={etat===x.id} onClick={()=>onChoisir(x.id)} style={{border:"1.5px solid "+x.couleur,background:etat===x.id?x.couleur:"#fff",color:etat===x.id?"#fff":x.couleur,borderRadius:16,padding:"5px 12px",fontSize:12,fontWeight:600,cursor:bloque?"default":"pointer",opacity:bloque?0.6:1}}>{x.lib}</button>)}
  </div>);
}

function CadrePiece({designation,reference,source,etat,onRetirer,children}){
  const e=ETATS_PIECE.find(x=>x.id===etat);const ign=etat==="ignorer";
  return(<div style={{padding:"8px 10px",borderRadius:7,border:"1px solid "+(!e||ign?"#E2E6EA":e.couleur),background:!e||ign?"#F8F9FA":e.fond,marginBottom:6}}>
    <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
      <span style={{flex:"1 1 150px",fontSize:13,fontWeight:500,opacity:ign?0.55:1,overflowWrap:"anywhere"}}>{designation}</span>
      {reference&&<span style={{fontSize:11,color:"#6B7280",background:"#fff",border:"1px solid #E2E6EA",borderRadius:4,padding:"2px 7px",overflowWrap:"anywhere"}}>{reference}</span>}
      {source&&<span style={{fontSize:10,background:source==="auto"?"#F0FFF4":"#EEF4FF",color:source==="auto"?"#22863A":"#1B4F8A",borderRadius:20,padding:"2px 7px"}}>{source==="auto"?"auto":"manuel"}</span>}
      {onRetirer&&<button type="button" onClick={onRetirer} style={{background:"none",border:"none",color:"#9CA3AF",cursor:"pointer",fontSize:16,padding:"0 2px"}} title="Supprimer">×</button>}
    </div>
    {children}
  </div>);
}

// Fenêtre ouverte dès qu'une pièce vient d'être saisie sur la fiche (demande du 28/12/2026) : le choix se fait tout de suite, sans
// attendre la validation de l'étape. Elle attend que la référence soit complète et que la case soit quittée. « Plus tard » : la pièce
// reste à choisir dans la section « Pièces » et à la validation de l'étape.
const signaturePiece=p=>p.cle+"|"+p.reference;
const caseEcrite=el=>!!el&&(el.tagName==="TEXTAREA"||(el.tagName==="INPUT"&&!["checkbox","radio","button","submit"].includes(el.type)));
// assez remplie pour demander : une référence complète, sauf pour les pièces qui n'en ont jamais
const pieceRemplie=p=>(!!p.reference||/^(Bobinage|Rotor|Silentblocs)/.test(p.designation))&&!referenceIncomplete(famille(p.designation),p.reference);
function FenetreSaisiePiece({detectees,nouvelles,pret,enCours,stock,bloque,erreur,onChoisir}){
  const vues=useRef(null); // pièces déjà là à l'ouverture de la fiche, déjà choisies ou remises à plus tard
  if(pret&&vues.current===null)vues.current=new Set(detectees.map(signaturePiece));
  const fraiches=vues.current?nouvelles.filter(p=>!vues.current.has(signaturePiece(p))&&pieceRemplie(p)):[];
  const cles=fraiches.map(signaturePiece).join("¤");
  const [ouverte,setOuverte]=useState(false);
  const [rappel,setRappel]=useState([]); // pièces prises du stock à scanner
  useEffect(()=>{
    if(!cles){setOuverte(false);return;}
    if(ouverte)return;
    const active=document.activeElement;let minut=null;
    const attendre=()=>{clearTimeout(minut);minut=setTimeout(()=>{const a=document.activeElement;if(!(a===active&&caseEcrite(a)))setOuverte(true);},900);};
    attendre();
    document.addEventListener("focusout",attendre,true);
    return()=>{clearTimeout(minut);document.removeEventListener("focusout",attendre,true);};
  },[cles,ouverte]);
  if(enCours||!(rappel.length||(ouverte&&fraiches.length)))return null;
  async function choisir(p,etat){
    if(!await onChoisir(p,etat))return;
    vues.current.add(signaturePiece(p));
    const aScanner=(etat==="stock"||etat==="nonrenouv")&&!stockEnPause()&&stock&&stock.ok&&trouverArticle(stock.articles,p.reference);
    if(aScanner)setRappel(r=>[...r,p]);
  }
  const plusTard=()=>{fraiches.forEach(p=>vues.current.add(signaturePiece(p)));setOuverte(false);};
  return(<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.55)",zIndex:440,display:"flex",alignItems:"center",justifyContent:"center",padding:12}}>
    <div role="dialog" aria-label="Choix pour la pièce saisie" style={{background:"#fff",borderRadius:14,width:"100%",maxWidth:520,maxHeight:"92vh",overflowY:"auto",padding:"16px 18px",boxShadow:"0 8px 40px rgba(0,0,0,0.3)"}}>
      {rappel.length&&!(ouverte&&fraiches.length)?<>
        <p style={{fontSize:17,fontWeight:700,margin:"0 0 10px"}}>📟 Pensez à la douchette</p>
        {rappel.map(p=><CadrePiece key={p.cle} designation={p.designation} reference={p.reference}><InfoStockPiece p={p} stock={stock}/></CadrePiece>)}
        <button type="button" onClick={()=>setRappel([])} style={{...S.p1,width:"100%",justifyContent:"center",marginTop:8}}>C'est noté</button>
      </>:<>
        <p style={{fontSize:17,fontWeight:700,margin:"0 0 4px"}}>🔧 {fraiches.length>1?"Que faire de ces pièces ?":"Que faire de cette pièce ?"}</p>
        <p style={{fontSize:13,color:"#6B7280",margin:"0 0 10px"}}>Touchez un choix : il est enregistré tout de suite.</p>
        {fraiches.map(p=><CadrePiece key={p.cle} designation={p.designation} reference={p.reference}>
          <BoutonsEtat designation={p.designation} onChoisir={e=>choisir(p,e)} bloque={bloque}/>
          <InfoStockPiece p={p} stock={stock} avantChoix/>
        </CadrePiece>)}
        {erreur&&<div style={{...S.alert,marginTop:8}}>{erreur}</div>}
        <button type="button" disabled={bloque} onClick={plusTard} style={{...S.p2,width:"100%",justifyContent:"center",marginTop:8}}>Plus tard</button>
      </>}
    </div>
  </div>);
}

function SectionMaterielCommander({v,ficheId,de,client,piecesInit,onSave,typeMateriel,qui,onSuite,pret,enCours}){
  const [newDesig,setNewDesig]=useState("");const [newRef,setNewRef]=useState("");
  const [occupe,setOccupe]=useState(false);const [message,setMessage]=useState(null);const [erreur,setErreur]=useState(null);
  const [stock,setStock]=useState(null);
  const ctxPersonne=React.useContext(PersonneCtx);const moi=ctxPersonne&&ctxPersonne.moi;
  useEtatStock(); // réaffiche si le stock passe en pause ou en service

  useEffect(()=>{lireStock().then(setStock);},[piecesInit]);

  const rows=piecesInit||[];
  const detectees=detecterPieces(v,typeMateriel);
  const {nouvelles,modifiees}=comparerPieces(detectees,rows);
  const proposes=choixProposes(nouvelles,stock&&stock.ok?stock.articles:null);
  const nouvelleRef=new Map(modifiees.map(p=>[p.id,p.reference]));
  const auteur=auteurPieces(qui,moi);
  const bloque=occupe||!ficheId;

  async function enregistrer(changements){
    if(bloque)return false;
    setOccupe(true);setErreur(null);setMessage(null);
    try{
      const r=await enregistrerPieces({ficheId,de,client,qui:auteur,...changements});
      onSave(r.pieces);
      if(onSuite)onSuite(r);
      if(r.demandees.length){notifierDemande(r.demandees,auteur);setMessage("📨 Demande envoyée : "+r.demandees.length+" pièce"+(r.demandees.length>1?"s":"")+" à commander");}
      else setMessage("✅ Enregistré");
      setOccupe(false);return true;
    }catch(e){setErreur("L'enregistrement n'a pas abouti (connexion ?) : réessayez.");setOccupe(false);return false;}
  }
  const changer=(p,etat)=>{
    const statut=statutDeEtat(etat),reference=nouvelleRef.has(p.id)?nouvelleRef.get(p.id):p.reference;
    // « pas commandée » par le bureau : retoucher « À commander » redemande la pièce
    if(p.statut!=="Non_commande"&&etatDeStatut(p.statut)===etat&&reference===p.reference)return;
    enregistrer({majs:[{id:p.id,designation:p.designation,reference,statut,avant:p.statut||"A_recommander"}]});
  };
  async function ajouter(etat){
    if(!newDesig.trim())return;
    const ok=await enregistrer({ajouts:[{designation:newDesig.trim(),reference:newRef.trim(),statut:statutDeEtat(etat),source:"manuel"}]});
    if(ok){setNewDesig("");setNewRef("");}
  }

  const ligne=p=>{
    const etat=p.statut==="Recu"||p.statut==="Commande"?"deja":p.statut==="Non_commande"?"":etatDeStatut(p.statut);
    const vu=p.statut==="Non_commande"?"✕ Pas commandée (décision du bureau) : touchez « À commander » pour la redemander.":p.statut==="Stock_traite"?"✓ Renouvelée par le bureau":p.statut==="Non_renouvele_vu"||p.statut==="Stock_non_renouvele"?"✓ Vu par le bureau : pas à renouveler":"";
    return(<CadrePiece key={p.id} designation={p.designation} reference={p.reference} source={p.source} etat={etat} onRetirer={p.source==="manuel"&&!figee(p)&&!bloque?()=>enregistrer({retraits:[p.id]}):null}>
      {figee(p)
        ?<div style={{marginTop:6,fontSize:13,fontWeight:700,color:p.statut==="Recu"?"#22863A":"#1B4F8A"}}>{p.statut==="Recu"?"✅ Reçue":"📦 En commande"}{p.updated_at?(p.statut==="Recu"?" le ":" depuis le ")+jourMois(p.updated_at):""}</div>
        :<BoutonsEtat designation={p.designation} etat={etat} onChoisir={e=>changer(p,e)} bloque={bloque}/>}
      {nouvelleRef.has(p.id)&&<div style={{marginTop:6,fontSize:12,color:"#8A4B00",fontWeight:600}}>La fiche indique maintenant « {nouvelleRef.get(p.id)||"sans référence"} » : touchez un choix pour mettre à jour.</div>}
      {vu&&<div style={{marginTop:6,fontSize:12,fontWeight:600,color:"#4B5563"}}>{vu}</div>}
      {prisDuStock(p)&&<InfoStockPiece p={p} stock={stock}/>}
      {p.statut==="Deja_commande"&&<div style={{marginTop:6,fontSize:11,color:"#1B4F8A"}}>En attente de réception (onglet « Matériel »).</div>}
    </CadrePiece>);
  };
  const enAttente=p=>(<CadrePiece key={p.cle} designation={p.designation} reference={p.reference} source="auto" etat={proposes[p.cle]}>
    <BoutonsEtat designation={p.designation} etat={proposes[p.cle]} onChoisir={e=>enregistrer({ajouts:[{designation:p.designation,reference:p.reference,statut:statutDeEtat(e),source:"auto"}]})} bloque={bloque}/>
    <div style={{marginTop:6,fontSize:11,color:"#8A4B00"}}>Pas encore enregistrée : demandée à la validation de l'étape, ou dès que vous choisissez.</div>
  </CadrePiece>);

  const autos=rows.filter(p=>p.source!=="manuel"),manuels=rows.filter(p=>p.source==="manuel");
  const nCmd=rows.filter(aCommander).length,nAtt=rows.filter(attendue).length;
  const titre=t=><p style={{fontSize:11,fontWeight:600,color:"#6B7280",textTransform:"uppercase",letterSpacing:".05em",margin:"10px 0 6px"}}>{t}</p>;

  return(<div style={{...S.card,border:"1px solid #E8720C"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14,flexWrap:"wrap",gap:8}}>
      <p style={{fontSize:14,fontWeight:700,margin:0}}>🔧 Pièces : prises du stock ou à commander</p>
      {nCmd+nAtt>0&&<span style={{background:"#FFF8E1",color:"#8A4B00",fontSize:12,padding:"3px 10px",borderRadius:20,fontWeight:600}}>{[nCmd?nCmd+" à commander":"",nAtt?nAtt+" en attente":""].filter(Boolean).join(" · ")}</span>}
    </div>
    <p style={{fontSize:12,color:"#6B7280",margin:"0 0 10px"}}>« Pris du stock » est proposé quand la pièce est en rayon. « Pris, ne pas renouveler » : prise à l'atelier, rien à racheter. « À commander » envoie une demande à l'administrateur. Chaque choix est enregistré tout de suite.</p>
    {!ficheId&&<p style={{fontSize:12,color:"#8A4B00",margin:"0 0 10px",fontWeight:600}}>Validez une étape d'abord pour enregistrer des pièces.</p>}
    {!rows.length&&!nouvelles.length&&<p style={{fontSize:13,color:"#9CA3AF",marginBottom:12}}>Aucune pièce détectée automatiquement. Ajoutez-en ci-dessous si besoin.</p>}

    {(autos.length>0||nouvelles.length>0)&&titre("Détecté sur la fiche")}
    {autos.map(ligne)}
    {nouvelles.map(enAttente)}
    {manuels.length>0&&titre("Ajouté à la main")}
    {manuels.map(ligne)}

    {titre("Ajouter une pièce")}
    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
      <input type="text" value={newDesig} onChange={e=>setNewDesig(e.target.value)} placeholder="Désignation de la pièce..." style={{...S.inp,flex:1,minWidth:160}}/>
      <input type="text" value={newRef} onChange={e=>setNewRef(e.target.value)} placeholder="Référence (optionnel)" style={{...S.inp,width:160}}/>
    </div>
    <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:8}}>
      {ETATS_PIECE.filter(x=>x.id!=="ignorer").map(x=><button type="button" key={x.id} disabled={bloque||!newDesig.trim()} onClick={()=>ajouter(x.id)} style={{border:"1.5px solid "+x.couleur,background:"#fff",color:x.couleur,borderRadius:16,padding:"6px 12px",fontSize:12,fontWeight:600,cursor:"pointer",opacity:bloque||!newDesig.trim()?0.5:1}}>+ {x.lib}</button>)}
    </div>

    {erreur&&<div style={{...S.alert,marginTop:10}}>{erreur}</div>}
    <div role="status" style={{fontSize:12,color:"#22863A",fontWeight:600,marginTop:8,minHeight:16}}>{occupe?"Enregistrement…":message||""}</div>
    <FenetreSaisiePiece detectees={avecCles(detectees)} nouvelles={nouvelles} pret={pret} enCours={enCours||!ficheId} stock={stock} bloque={bloque} erreur={erreur}
      onChoisir={(p,etat)=>enregistrer({ajouts:[{designation:p.designation,reference:p.reference,statut:statutDeEtat(etat),source:"auto"}]})}/>
  </div>);
}

// Fenêtre ouverte à la validation d'une étape quand la fiche signale des pièces pas encore demandées (ou dont la référence a changé).
function ConfirmationPieces({demande,fiche,qui,onFait,onFermer}){
  const {nouvelles,modifiees,retraits,stock}=demande;
  const ctxPersonne=React.useContext(PersonneCtx);
  const auteur=auteurPieces(qui,ctxPersonne&&ctxPersonne.moi);
  const [choix,setChoix]=useState(()=>({...choixProposes(nouvelles,stock&&stock.ok?stock.articles:null),...Object.fromEntries(modifiees.map(p=>[p.id,etatDeStatut(p.statut)]))}));
  const [occupe,setOccupe]=useState(false);const [erreur,setErreur]=useState(null);
  const liste=[...modifiees.map(p=>({...p,k:p.id})),...nouvelles.map(p=>({...p,k:p.cle}))];
  const nbCmd=liste.filter(p=>choix[p.k]==="commander").length;
  async function confirmer(){
    setOccupe(true);setErreur(null);
    try{
      const r=await enregistrerPieces({ficheId:demande.fid,de:fiche.de,client:fiche.client,qui:auteur,retraits,
        ajouts:nouvelles.map(p=>({designation:p.designation,reference:p.reference,statut:statutDeEtat(choix[p.cle]),source:"auto"})),
        majs:modifiees.map(p=>({id:p.id,designation:p.designation,reference:p.reference,statut:statutDeEtat(choix[p.id]),avant:p.statut||"A_recommander"}))});
      if(r.demandees.length)notifierDemande(r.demandees,auteur);
      onFait(r);
    }catch(e){setErreur("L'enregistrement n'a pas abouti (connexion ?) : réessayez.");setOccupe(false);}
  }
  return(<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.55)",zIndex:450,display:"flex",alignItems:"center",justifyContent:"center",padding:12}}>
    <div role="dialog" aria-label="Pièces à prévoir" style={{background:"#fff",borderRadius:14,width:"100%",maxWidth:520,maxHeight:"92vh",display:"flex",flexDirection:"column",boxShadow:"0 8px 40px rgba(0,0,0,0.3)"}}>
      <div style={{padding:"16px 18px 8px"}}>
        <p style={{fontSize:17,fontWeight:700,margin:"0 0 4px"}}>🔧 Pièces à prévoir</p>
        <p style={{fontSize:13,color:"#6B7280",margin:0}}>Vérifiez le choix de chaque pièce puis confirmez.</p>
      </div>
      <div style={{overflowY:"auto",padding:"4px 18px",flex:"1 1 auto",minHeight:0}}>
        {liste.map(p=><CadrePiece key={p.k} designation={p.designation} reference={p.reference} etat={choix[p.k]}>
          <BoutonsEtat designation={p.designation} etat={choix[p.k]} onChoisir={e=>setChoix(c=>({...c,[p.k]:e}))} bloque={occupe}/>
          {choix[p.k]==="stock"&&<InfoStockPiece p={p} stock={stock}/>}
        </CadrePiece>)}
      </div>
      <div style={{padding:"10px 18px 16px",borderTop:"1px solid #E2E6EA"}}>
        {erreur&&<div style={{...S.alert,marginBottom:8}}>{erreur}</div>}
        <button type="button" disabled={occupe} onClick={confirmer} style={{...S.p1,width:"100%",justifyContent:"center",opacity:occupe?0.6:1}}>{occupe?"Enregistrement…":nbCmd?"Confirmer et demander "+nbCmd+" pièce"+(nbCmd>1?"s":""):"Confirmer"}</button>
        {erreur&&<button type="button" onClick={onFermer} style={{...S.p2,width:"100%",justifyContent:"center",marginTop:8}}>Fermer</button>}
      </div>
    </div>
  </div>);
}

// ─── APERÇU FICHE ───────────────────────────────────────────────────────
function ApercuFiche({v,photos,statutChantier,commentaires,pieces,nrMap,champsData,etapesData,onClose}){
  const html=genHtml(v,photos||[],statutChantier,commentaires||"",pieces||[],nrMap||{},champsData,etapesData);
  const nomFichier="Fiche_"+(v.de||"sans_de")+"_"+(v.client||"");
  useEffect(()=>{
    afficherApercu(html,nomFichier);
  },[html]);
  onClose();
  return null;
}


// ─── STOCKAGE SUPABASE ──────────────────────────────────────────────────
// Poids moyen d'une photo réduite (mesuré le 24/12/2026 : 164 Mo pour 518 photos ; avant la réduction, l'appli comptait 1,5 Mo).
const MO_PAR_PHOTO=0.3;
function estimerMo(nb){return nb?Math.max(1,Math.round(nb*MO_PAR_PHOTO)):0;}
async function getStorageUsage(){
  try{
    const SUPA_URL="https://pupbzngvudprcweukuoi.supabase.co";
    const SUPA_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB1cGJ6bmd2dWRwcmN3ZXVrdW9pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxODY3NDAsImV4cCI6MjA5Nzc2Mjc0MH0.jn025v42M3qNpAKfvy49cdCySBdTqwRz99b1EfaKYoo";
    // Nombre exact de photos, sans charger les lignes (une lecture s'arrête à 1 000) : il est dans l'en-tête « content-range ».
    const r=await fetch(`${SUPA_URL}/rest/v1/fiche_photos?select=storage_path&storage_path=not.like.archive:*`,{method:"HEAD",headers:{"apikey":SUPA_KEY,"Authorization":`Bearer ${SUPA_KEY}`,"Prefer":"count=exact"}});
    const nb=r.ok?Number((r.headers.get("content-range")||"").split("/")[1]):NaN;
    if(!Number.isFinite(nb))return null;
    const estMo=estimerMo(nb);
    const pct=Math.round((estMo/1024)*100);
    return {nbPhotos:nb,estMo,pct:Math.min(pct,100)};
  }catch(e){return null;}
}

// « Mise à jour » : recharge la page, qui reprend alors la dernière version publiée (même effet que fermer et rouvrir l'appli ; la personne
// choisie et la fiche atelier ouverte sont conservées). Demande du 21/12/2026. Petit rond dans le bandeau ; sous 700 px (bandeau plein), ligne du menu ☰.
function mettreAJour(){if(window.confirm("Mettre à jour l'application ?\n\nLa page se recharge : enregistrez d'abord ce que vous êtes en train de saisir."))window.location.reload();}
const IconeMaj=()=><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>;
function BoutonMiseAJour(){
  return(<button type="button" className="maj-appli" onClick={mettreAJour} title="Mettre à jour l'application" aria-label="Mettre à jour l'application" style={{background:"transparent",border:"none",padding:0,width:30,height:30,cursor:"pointer",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
    <span style={{width:28,height:28,borderRadius:"50%",background:"rgba(255,255,255,0.15)",border:"1px solid rgba(255,255,255,0.25)",display:"flex",alignItems:"center",justifyContent:"center"}}><IconeMaj/></span>
  </button>);
}

function BadgeStockage({onClick}){
  const [usage,setUsage]=React.useState(null);
  useEffect(()=>{
    getStorageUsage().then(u=>setUsage(u));
    const t=setInterval(()=>getStorageUsage().then(u=>setUsage(u)),60000);
    return()=>clearInterval(t);
  },[]);
  const largeur=useWidth();
  const pct=usage?.pct||0;
  const estMo=usage?.estMo||0;
  const barColor=pct>=90?"#D73A49":pct>=70?"#E8720C":"#22863A";
  return(<button onClick={onClick} style={{display:"flex",alignItems:"center",gap:7,background:"rgba(255,255,255,0.12)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:20,padding:"4px 12px",cursor:"pointer",color:"#fff",fontSize:11}}>
    <span style={{fontWeight:600,whiteSpace:"nowrap"}}>📦 {estMo} Mo</span>
    {largeur>=340&&<div style={{width:60,height:6,background:"rgba(255,255,255,0.2)",borderRadius:6,overflow:"hidden"}}>
      <div style={{height:6,borderRadius:6,background:barColor,width:Math.min(pct,100)+"%",transition:"width .5s"}}/>
    </div>}
    <span style={{fontSize:10,opacity:0.8,whiteSpace:"nowrap"}}>{pct}%</span>
    {largeur>=380&&<span style={{fontSize:10,opacity:0.7}}>Gérer</span>}
  </button>);
}

function PageStockage({fiches,onRetour,archivage,admin}){
  const [photos,setPhotos]=React.useState([]);
  const [loading,setLoading]=React.useState(true);
  const [selection,setSelection]=React.useState({});
  const [exportEnCours,setExportEnCours]=React.useState(false);
  const [confirmSuppr,setConfirmSuppr]=React.useState(false);
  const [suppEnCours,setSuppEnCours]=React.useState(false);
  const [msg,setMsg]=React.useState(null);

  const CINQ_MOIS=5*30*24*60*60*1000;

  useEffect(()=>{
    (async()=>{
      // lecture par paquets : la base ne rend pas plus de 1 000 lignes à la fois
      const toutes=[];
      for(let debut=0;;debut+=1000){
        const p=await db.get("fiche_photos","?select=*&order=created_at&limit=1000&offset="+debut);
        if(!Array.isArray(p))break;
        toutes.push(...p);
        if(p.length<1000)break;
      }
      setPhotos(toutes.filter(pp=>!estArchivee(pp)).map(pp=>({...pp,url:db.photoUrl(pp.storage_path)})));
      setLoading(false);
    })();
  },[archivage.progres]);

  // Grouper les photos par fiche_id
  const parFiche={};
  photos.forEach(p=>{
    if(!parFiche[p.fiche_id])parFiche[p.fiche_id]={fiche_id:p.fiche_id,photos:[]};
    parFiche[p.fiche_id].photos.push(p);
  });

  // Fiches candidates = Terminé OU Abandonné OU > 5 mois
  const maintenant=Date.now();
  const candidates=fiches.filter(f=>{
    const nbPhotos=parFiche[f.id]?.photos?.length||0;
    if(nbPhotos===0)return false;
    const ancienne=(maintenant-new Date(f.updated_at||f.created_at).getTime())>CINQ_MOIS;
    return f.statut_chantier==="Termine"||f.statut_chantier==="Abandonne"||ancienne;
  });

  function toggleSel(id){setSelection(prev=>({...prev,[id]:!prev[id]}));}
  function toutSelectionner(){const s={};candidates.forEach(f=>{s[f.id]=true;});setSelection(s);}
  function toutDeselectionner(){setSelection({});}
  const selectionIds=Object.keys(selection).filter(id=>selection[id]);
  const photosSelectionnees=selectionIds.flatMap(id=>parFiche[id]?.photos||[]);
  const estMoTotal=estimerMo(photos.length);
  const estMoSel=estimerMo(photosSelectionnees.length);

  async function exporter(){
    if(photosSelectionnees.length===0)return;
    setExportEnCours(true);
    // un ZIP par fiche : d'une fiche à l'autre les photos portent les mêmes noms
    for(const id of selectionIds){
      const f=fiches.find(x=>String(x.id)===String(id));
      if(f&&parFiche[id])await telechargerZip(parFiche[id].photos,null,nomArchive({client:f.client,de:f.de,lieu:f.materiel}));
      await new Promise(r=>setTimeout(r,600));
    }
    setExportEnCours(false);
  }

  async function supprimerPhotos(){
    setSuppEnCours(true);
    try{
      let fichiersEfface=0;
      for(const id of selectionIds){
        const r=await supprimerPhotosDeFiche("fiche_photos",id); // lignes ET fichiers du stockage
        fichiersEfface+=r.fichiers;
      }
      setPhotos(prev=>prev.filter(p=>!selectionIds.includes(p.fiche_id)));
      setSelection({});
      setConfirmSuppr(false);
      setMsg("✅ Photos supprimées ("+fichiersEfface+" fichier"+(fichiersEfface>1?"s":"")+" effacé"+(fichiersEfface>1?"s":"")+" du stockage) — les fiches et toutes les données sont conservées intactes.");
      setTimeout(()=>setMsg(null),5000);
    }catch(e){setMsg("Erreur : "+e.message);}
    setSuppEnCours(false);
  }

  function raisonCandidate(f){
    const ancienne=(maintenant-new Date(f.updated_at||f.created_at).getTime())>CINQ_MOIS;
    if(f.statut_chantier==="Termine")return{label:"Terminé",color:"#6B7280",bg:"#F5F6F8"};
    if(f.statut_chantier==="Abandonne")return{label:"Abandonné",color:"#9B59B6",bg:"#F5EEF8"};
    if(ancienne)return{label:"+5 mois",color:"#E8720C",bg:"#FFF8E1"};
    return{label:"",color:"",bg:""};
  }

  return(<div style={{maxWidth:"var(--lp,900px)",margin:"0 auto",padding:"20px 16px"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20,flexWrap:"wrap",gap:10}}>
      <div>
        <h2 style={{fontSize:20,fontWeight:700,margin:0}}>🗂 Gestion du stockage</h2>
        <p style={{fontSize:13,color:"#6B7280",margin:"4px 0 0"}}>{photos.length} photos · ~{estMoTotal} Mo utilisés sur 1 024 Mo</p>
      </div>
      <button style={S.p2} onClick={onRetour}>← Retour</button>
    </div>

    <div style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",padding:"12px 16px",marginBottom:16}}>
      <div style={{height:8,background:"#F3F4F6",borderRadius:8,overflow:"hidden",marginBottom:8}}>
        <div style={{height:8,borderRadius:8,width:Math.min((estMoTotal/1024)*100,100)+"%",background:estMoTotal/1024>=0.9?"#D73A49":estMoTotal/1024>=0.8?"#E8720C":"#22863A",transition:"width .4s"}}/>
      </div>
      <p style={{fontSize:12,color:"#6B7280",margin:0}}>~{estMoTotal} Mo / 1 024 Mo ({Math.round((estMoTotal/1024)*100)}%) — estimation basée sur {photos.length} photos</p>
    </div>

    {msg&&<div style={{background:"#F0FFF4",border:"1px solid #22863A",borderRadius:8,padding:"10px 16px",marginBottom:16,fontSize:13,color:"#22863A"}}>{msg}</div>}
    <CarteArchivage archivage={archivage} admin={admin}/>

    <div style={{display:"flex",gap:10,marginBottom:12,flexWrap:"wrap",alignItems:"center"}}>
      <span style={{fontSize:13,color:"#6B7280"}}>{candidates.length} dossier{candidates.length>1?"s":""} candidat{candidates.length>1?"s":""} · {selectionIds.length} sélectionné{selectionIds.length>1?"s":""} (~{estMoSel} Mo)</span>
      <button onClick={toutSelectionner} style={{...S.p2,fontSize:12,padding:"4px 12px"}}>Tout sélectionner</button>
      <button onClick={toutDeselectionner} style={{...S.p2,fontSize:12,padding:"4px 12px"}}>Tout déselectionner</button>
    </div>

    {loading&&<div style={{textAlign:"center",padding:32,color:"#9CA3AF"}}>Chargement…</div>}
    {!loading&&candidates.length===0&&<div style={{textAlign:"center",padding:32,color:"#9CA3AF",background:"#fff",borderRadius:10,border:"1px solid #E2E6EA"}}>
      <p style={{fontSize:16,margin:"0 0 8px"}}>✅ Aucun dossier à nettoyer</p>
      <p style={{fontSize:13,color:"#9CA3AF",margin:0}}>Tous vos dossiers actifs ont moins de 5 mois</p>
    </div>}

    {candidates.map(f=>{
      const nb=parFiche[f.id]?.photos?.length||0;
      const raison=raisonCandidate(f);
      const sel=!!selection[f.id];
      return(<div key={f.id} style={{background:"#fff",borderRadius:10,border:"1.5px solid "+(sel?"#1B4F8A":"#E2E6EA"),marginBottom:8,padding:"12px 16px",display:"flex",alignItems:"center",gap:12,flexWrap:"wrap",cursor:"pointer"}} onClick={()=>toggleSel(f.id)}>
        <input type="checkbox" checked={sel} onChange={()=>toggleSel(f.id)} onClick={e=>e.stopPropagation()} style={{width:18,height:18,cursor:"pointer",accentColor:"#1B4F8A"}}/>
        <div style={{flex:1,minWidth:120}}>
          <span style={{fontSize:13,fontWeight:700,color:"#1B4F8A"}}>{f.de}</span>
          <span style={{fontSize:13,marginLeft:8}}>{f.client||"—"}</span>
          <span style={{fontSize:11,marginLeft:8,color:"#9CA3AF"}}>{f.materiel||""}</span>
        </div>
        <span style={{fontSize:11,fontWeight:600,padding:"2px 8px",borderRadius:20,background:raison.bg,color:raison.color}}>{raison.label}</span>
        <span style={{fontSize:12,color:"#6B7280"}}>📷 {nb} photo{nb>1?"s":""} (~{estimerMo(nb)} Mo)</span>
      </div>);
    })}

    {selectionIds.length>0&&<div style={{position:"sticky",bottom:0,background:"#fff",borderTop:"1.5px solid #E2E6EA",padding:"14px 0",marginTop:16,display:"flex",gap:12,flexWrap:"wrap",alignItems:"center",justifyContent:"flex-end"}}>
      {!confirmSuppr?(<>
        <button onClick={exporter} disabled={exportEnCours} style={{...S.p1,background:"#22863A",opacity:exportEnCours?0.6:1}}>
          {exportEnCours?"⏳ Export en cours…":"📥 Exporter : un ZIP par dossier ("+selectionIds.length+")"}
        </button>
        <button onClick={()=>setConfirmSuppr(true)} style={S.pDanger}>📷 Supprimer les photos ({selectionIds.length})</button>
      </>):(<div style={{background:"#FFF5F5",border:"1.5px solid #D73A49",borderRadius:10,padding:"14px 18px",width:"100%"}}>
        <p style={{fontSize:14,fontWeight:700,color:"#D73A49",margin:"0 0 8px"}}>⚠️ Confirmation requise</p>
        <p style={{fontSize:13,margin:"0 0 14px"}}>Avez-vous bien sauvegardé ces photos sur votre NAS ou un autre support avant de supprimer ?</p>
        <p style={{fontSize:12,color:"#6B7280",margin:"0 0 14px"}}>Les fiches, mesures et données seront conservées. Seules les photos seront supprimées de Supabase.</p>
        <div style={{display:"flex",gap:10}}>
          <button onClick={supprimerPhotos} disabled={suppEnCours} style={{...S.pDanger,opacity:suppEnCours?0.6:1}}>{suppEnCours?"Suppression…":"✅ Oui, j'ai sauvegardé — supprimer les photos"}</button>
          <button onClick={()=>setConfirmSuppr(false)} style={S.p2}>❌ Non, annuler</button>
        </div>
      </div>)}
    </div>}
  </div>);
}


// ─── PAGE STATISTIQUES ──────────────────────────────────────────────────
function PageStats({fiches,pieces}){
  const [periode,setPeriode]=useState("total");

  function filtrerParPeriode(liste){
    if(periode==="total")return liste;
    const now=new Date();
    const mois=periode==="6mois"?6:12;
    const limite=new Date(now.getFullYear(),now.getMonth()-mois,now.getDate());
    return liste.filter(f=>new Date(f.created_at||f.updated_at)>=limite);
  }

  const fichesFilt=filtrerParPeriode(fiches);
  const piecesFilt=filtrerParPeriode(pieces).filter(p=>p.statut!=="Ignore");

  // Stats statuts
  const parStatut={};
  STATUTS_CHANTIER.forEach(s=>{parStatut[s.id]=fichesFilt.filter(f=>(f.statut_chantier||"A_demonter")===s.id).length;});
  const total=fichesFilt.length;

  // Taux conversion : Devis -> (En_commande + A_remonter + Termine)
  const totalDevis=fichesFilt.filter(f=>["Devis","En_commande","A_remonter","Rapport_a_faire","Termine"].includes(f.statut_chantier||"A_demonter")).length;
  const devisAcceptes=fichesFilt.filter(f=>["En_commande","A_remonter","Rapport_a_faire","Termine"].includes(f.statut_chantier)).length;
  const tauxConversion=totalDevis>0?Math.round((devisAcceptes/totalDevis)*100):0;
  const tauxAbandon=total>0?Math.round(((parStatut["Abandonne"]||0)/total)*100):0;
  const tauxTermine=total>0?Math.round(((parStatut["Termine"]||0)/total)*100):0;

  // Stats par technicien
  const parTech={};
  fichesFilt.forEach(f=>{const t=f.tech_entree||"—";if(!parTech[t])parTech[t]=0;parTech[t]++;});
  const techList=Object.entries(parTech).sort((a,b)=>b[1]-a[1]).slice(0,8);

  // Top clients
  const parClient={};
  fichesFilt.forEach(f=>{const c=f.client||"—";if(!parClient[c])parClient[c]=0;parClient[c]++;});
  const clientList=Object.entries(parClient).sort((a,b)=>b[1]-a[1]).slice(0,5);

  // Stats matériel
  const nAReco=piecesFilt.filter(p=>p.statut==="A_recommander"||!p.statut).length;
  const nCommande=piecesFilt.filter(p=>p.statut==="Commande").length;
  const parPiece={};
  piecesFilt.forEach(p=>{const d=p.designation||"—";if(!parPiece[d])parPiece[d]=0;parPiece[d]++;});
  const pieceList=Object.entries(parPiece).sort((a,b)=>b[1]-a[1]).slice(0,5);

  // Stats par mois (12 derniers mois)
  const parMois={};
  const now2=new Date();
  for(let i=11;i>=0;i--){
    const d=new Date(now2.getFullYear(),now2.getMonth()-i,1);
    const k=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
    parMois[k]=0;
  }
  fiches.forEach(f=>{
    if(f.created_at){
      const d=new Date(f.created_at);
      const k=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
      if(parMois[k]!==undefined)parMois[k]++;
    }
  });
  const moisData=Object.entries(parMois).slice(-6);
  const maxMois=Math.max(...moisData.map(m=>m[1]),1);

  const card=(titre,valeur,detail,color="#1B4F8A")=>(
    <div style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",padding:"14px 16px"}}>
      <div style={{fontSize:11,color:"#6B7280",marginBottom:4,fontWeight:500}}>{titre}</div>
      <div style={{fontSize:28,fontWeight:700,color,lineHeight:1}}>{valeur}</div>
      {detail&&<div style={{fontSize:11,color:"#9CA3AF",marginTop:4}}>{detail}</div>}
    </div>
  );

  return(<div style={{maxWidth:"var(--lp,1000px)",margin:"0 auto",padding:"20px 16px"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20,flexWrap:"wrap",gap:10}}>
      <h2 style={{fontSize:20,fontWeight:700,margin:0}}>📊 Statistiques atelier</h2>
      <div style={{display:"flex",gap:6}}>
        {[["6mois","6 derniers mois"],["annee","Dernière année"],["total","Total"]].map(([v,l])=>(
          <button key={v} onClick={()=>setPeriode(v)} style={{padding:"6px 14px",borderRadius:20,border:"1.5px solid "+(periode===v?"#1B4F8A":"#E2E6EA"),background:periode===v?"#1B4F8A":"#fff",color:periode===v?"#fff":"#6B7280",fontSize:12,fontWeight:600,cursor:"pointer"}}>{l}</button>
        ))}
      </div>
    </div>

    {/* Vue globale */}
    <div style={{fontSize:13,fontWeight:700,color:"#1B4F8A",marginBottom:8,paddingBottom:4,borderBottom:"2px solid #EEF4FF"}}>Vue globale</div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:10,marginBottom:20}}>
      {card("Total dossiers",total,"",  "#1B4F8A")}
      {card("Taux conversion devis",tauxConversion+"%","Devis → Accepté","#22863A")}
      {card("Taux abandon",tauxAbandon+"%","Sur total dossiers","#D73A49")}
      {card("Taux terminé",tauxTermine+"%","Sur total dossiers","#6B7280")}
    </div>

    {/* Répartition par statut */}
    <div style={{fontSize:13,fontWeight:700,color:"#1B4F8A",marginBottom:8,paddingBottom:4,borderBottom:"2px solid #EEF4FF"}}>Répartition par statut</div>
    <div style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",padding:"14px 16px",marginBottom:20}}>
      {STATUTS_CHANTIER.map(s=>{
        const n=parStatut[s.id]||0;
        const pct=total>0?Math.round((n/total)*100):0;
        return(<div key={s.id} style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
          <span style={{fontSize:12,fontWeight:600,color:s.color,width:120,flexShrink:0}}>{s.label}</span>
          <div style={{flex:1,background:"#F5F6F8",borderRadius:20,height:8,overflow:"hidden"}}>
            <div style={{height:8,borderRadius:20,background:s.color,width:pct+"%",transition:"width .4s"}}/>
          </div>
          <span style={{fontSize:12,fontWeight:700,color:"#1A1A2E",width:30,textAlign:"right"}}>{n}</span>
          <span style={{fontSize:11,color:"#9CA3AF",width:32}}>{pct}%</span>
        </div>);
      })}
    </div>

    {/* Activité par mois */}
    <div style={{fontSize:13,fontWeight:700,color:"#1B4F8A",marginBottom:8,paddingBottom:4,borderBottom:"2px solid #EEF4FF"}}>Activité — 6 derniers mois</div>
    <div style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",padding:"14px 16px",marginBottom:20}}>
      <div style={{display:"flex",alignItems:"flex-end",gap:8,height:80}}>
        {moisData.map(([k,n])=>{
          const h=maxMois>0?Math.round((n/maxMois)*64):0;
          const [y,m]=k.split("-");
          const nom=["Jan","Fév","Mar","Avr","Mai","Jun","Jul","Aoû","Sep","Oct","Nov","Déc"][parseInt(m)-1];
          return(<div key={k} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
            <span style={{fontSize:10,fontWeight:700,color:"#1B4F8A"}}>{n||""}</span>
            <div style={{width:"100%",background:"#EEF4FF",borderRadius:"4px 4px 0 0",height:h+4,minHeight:4,transition:"height .4s"}}/>
            <span style={{fontSize:9,color:"#9CA3AF"}}>{nom}</span>
          </div>);
        })}
      </div>
    </div>

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(260px,100%),1fr))",gap:16,marginBottom:20}}>
      {/* Par technicien */}
      <div>
        <div style={{fontSize:13,fontWeight:700,color:"#1B4F8A",marginBottom:8,paddingBottom:4,borderBottom:"2px solid #EEF4FF"}}>Par technicien</div>
        <div style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",padding:"12px 16px"}}>
          {techList.length===0&&<div style={{fontSize:12,color:"#9CA3AF",textAlign:"center",padding:12}}>Aucune donnée</div>}
          {techList.map(([t,n])=>(
            <div key={t} style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
              <span style={{fontSize:12,fontWeight:600,color:"#1B4F8A",width:36,flexShrink:0,background:"#EEF4FF",textAlign:"center",padding:"2px 4px",borderRadius:4}}>{t}</span>
              <div style={{flex:1,background:"#F5F6F8",borderRadius:20,height:6,overflow:"hidden"}}>
                <div style={{height:6,borderRadius:20,background:"#1B4F8A",width:Math.round((n/(techList[0]?.[1]||1))*100)+"%"}}/>
              </div>
              <span style={{fontSize:12,fontWeight:700,color:"#1A1A2E",width:24,textAlign:"right"}}>{n}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Top clients */}
      <div>
        <div style={{fontSize:13,fontWeight:700,color:"#1B4F8A",marginBottom:8,paddingBottom:4,borderBottom:"2px solid #EEF4FF"}}>Top 5 clients</div>
        <div style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",padding:"12px 16px"}}>
          {clientList.length===0&&<div style={{fontSize:12,color:"#9CA3AF",textAlign:"center",padding:12}}>Aucune donnée</div>}
          {clientList.map(([c,n],i)=>(
            <div key={c} style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
              <span style={{fontSize:10,color:"#9CA3AF",width:16,textAlign:"center"}}>{i+1}</span>
              <span style={{fontSize:12,flex:1,minWidth:0,fontWeight:500,color:"#1A1A2E",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}} title={c}>{c}</span>
              <span style={{fontSize:12,fontWeight:700,color:"#1B4F8A",background:"#EEF4FF",padding:"2px 8px",borderRadius:10}}>{n}</span>
            </div>
          ))}
        </div>
      </div>
    </div>

    {/* Matériel */}
    <div style={{fontSize:13,fontWeight:700,color:"#1B4F8A",marginBottom:8,paddingBottom:4,borderBottom:"2px solid #EEF4FF"}}>Matériel à renouveler</div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:10,marginBottom:16}}>
      {card("À recommander",nAReco,"Pièces en attente","#E8720C")}
      {card("Commandées",nCommande,"Pièces commandées","#22863A")}
      {card("Total pièces",piecesFilt.length,"Sur la période","#6B7280")}
    </div>
    <div style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",padding:"14px 16px"}}>
      <div style={{fontSize:12,fontWeight:600,color:"#6B7280",marginBottom:8}}>Top pièces commandées</div>
      {pieceList.length===0&&<div style={{fontSize:12,color:"#9CA3AF",textAlign:"center",padding:8}}>Aucune donnée</div>}
      {pieceList.map(([d,n],i)=>(
        <div key={d} style={{display:"flex",alignItems:"center",gap:8,marginBottom:5}}>
          <span style={{fontSize:10,color:"#9CA3AF",width:16,textAlign:"center"}}>{i+1}</span>
          <span style={{fontSize:12,flex:1,color:"#1A1A2E"}}>{d}</span>
          <span style={{fontSize:12,fontWeight:700,color:"#E8720C",background:"#FFF8E1",padding:"2px 8px",borderRadius:10}}>{n}×</span>
        </div>
      ))}
    </div>
  </div>);
}

// ─── PAGE SUIVI MATÉRIEL ─────────────────────────────────────────────────


// ─── TABLEAU DE BORD ─────────────────────────────────────────────────────
function PageDashboard({archivage,admin,clients,fiches,pieces,commandesResume,demandesMat,onDemandeMateriel,onVoirMateriel,onOuvrirFiche,onNaviguer}){
  const largeurD=useWidth();
  const telephone=largeurD<600; // sur téléphone : raccourcis seulement, les notifications restent sur tablette et ordinateur
  const largeD=largeurD>=1100; // ordinateur : les blocs de notifications se rangent sur deux colonnes
  const [delaisMap,setDelaisMap]=useState({});
  const [exportBusy,setExportBusy]=useState(null);
  const [stockDash,setStockDash]=useState(null);
  const etatStock=useEtatStock();
  useEffect(()=>{if(admin&&etatStock!=="pause")lireStock().then(setStockDash);else setStockDash(null);},[admin,etatStock]);
  const alertesCmd=useAlertesDossiers(!!admin); // dossiers de commandes par fournisseur : lignes dont la date limite est dépassée ou proche (administrateur)
  // articles dont le stock a atteint le minimum (même règle que « À renouveler » de la page Stock ; une ligne par groupe de roulements réunis) ; ruptures d'abord
  const stockBas=admin&&stockDash&&stockDash.ok?stockDash.articles.filter(a=>estPrincipal(a)&&alerteStock(a.famille)&&sousMini(a)).sort((a,b)=>(qteEff(a)>0)-(qteEff(b)>0)||String(a.reference).localeCompare(String(b.reference),"fr",{numeric:true})):[];
  useEffect(()=>{
    if(!fiches.length){setDelaisMap({});return;}
    const ids=fiches.map(f=>f.id).join(",");
    db.get("fiche_valeurs","?fiche_id=in.("+ids+")&champ_id=in.(date_entree,delai_valeur,delai_unite,delai_date,delai_echeance,devis_necessaire,bon_commande_recu,echeance_fin)").then(rows=>{
      if(!Array.isArray(rows))return;
      const m={};
      rows.forEach(r=>{if(!m[r.fiche_id])m[r.fiche_id]={};m[r.fiche_id][r.champ_id]=r.valeur;});
      setDelaisMap(m);
    }).catch(()=>{});
  },[fiches.map(f=>f.id).join(",")]);

  const devisEnAttente=fiches.filter(f=>(f.statut_chantier||"A_demonter")==="Devis");

  const fichesActives=fiches.filter(f=>!["Termine","Abandonne"].includes(f.statut_chantier||"A_demonter"));
  const avecUrgence=fichesActives
    .map(f=>({f,urgence:delaisMap[f.id]?urgenceInfo(delaisMap[f.id],f.statut_chantier||"A_demonter"):null}))
    .filter(x=>x.urgence&&(x.urgence.id==="urgent"||x.urgence.id==="rapide"))
    .sort((a,b)=>a.urgence.jours-b.urgence.jours);
  const fichesUrgentes=avecUrgence.filter(x=>x.urgence.id==="urgent");
  const fichesRapides=avecUrgence.filter(x=>x.urgence.id==="rapide");

  const fichesParDe={};fiches.forEach(f=>{if(f.de)fichesParDe[f.de.trim().toLowerCase()]=f;});
  const piecesAReco=admin?pieces.filter(p=>p.statut==="A_recommander"||!p.statut):[];
  const parDEReco={};
  piecesAReco.forEach(p=>{if(!parDEReco[p.de])parDEReco[p.de]={de:p.de,client:p.client,n:0};parDEReco[p.de].n++;});
  const listeDEReco=Object.values(parDEReco);

  const commandesAlerte=(commandesResume?.retard||0)+(commandesResume?.aCompleter||0);
  const nbAArchiver=fiches.filter(f=>f.statut_chantier==="Termine"&&archivage.attente[f.id]).length+(archivage.progres||archivage.bilan?1:0);
  const matDemandes=admin&&demandesMat?demandesMat.demandes:[];
  const nbMat=matDemandes.length;
  const nbMatRenouveler=matDemandes.filter(l=>l.type==="renouveler").length;
  const matAffichees=matDemandes.slice(0,6);
  const rienASignaler=devisEnAttente.length===0&&fichesUrgentes.length===0&&fichesRapides.length===0&&listeDEReco.length===0&&commandesAlerte===0&&nbAArchiver===0&&nbMat===0&&stockBas.length===0&&!(admin&&alertesCmd.lignes.length>0);

  async function exporterFiche(f){
    setExportBusy(f.id);
    try{
      const d=await chargerPourExport(f);
      await telechargerZip(d.photos,d.valeurs,nomArchive({client:d.valeurs.client,de:d.valeurs.de,lieu:d.valeurs.materiel_lieu}),d.opts);
      await db.upsert("fiche_valeurs",{fiche_id:f.id,champ_id:"__export_nas",valeur:"fait"},"fiche_id,champ_id");
      await archivage.rafraichir();
    }catch(e){}
    setExportBusy(null);
  }

  // l'export a déjà été fait ailleurs : on retire simplement la notification (même marqueur que l'export)
  async function dejaExporte(f){
    setExportBusy(f.id);
    try{
      await db.upsert("fiche_valeurs",{fiche_id:f.id,champ_id:"__export_nas",valeur:"fait"},"fiche_id,champ_id");
      await archivage.rafraichir();
    }catch(e){}
    setExportBusy(null);
  }

  const ligneFiche=(f,detail)=>(
    <div key={f.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,background:"#fff",border:"1px solid #F3D9A8",borderRadius:6,padding:"8px 10px",marginBottom:6}}>
      <div style={{fontSize:12,minWidth:0}}>
        <strong>{f.de}</strong> — {f.client||"—"}
        {detail&&<div style={{fontSize:11,color:"#9CA3AF"}}>{detail}</div>}
      </div>
      <button onClick={()=>onOuvrirFiche(f)} style={{...S.p2,fontSize:11,padding:"5px 10px",whiteSpace:"nowrap"}}>📂 Ouvrir</button>
    </div>
  );

  const section=(titre,color,bg,contenu)=>(
    <div style={{background:bg,border:"1px solid "+color,borderRadius:10,padding:"12px 14px",marginBottom:16}}>
      <div style={{fontSize:13,fontWeight:700,color,marginBottom:8}}>{titre}</div>
      {contenu}
    </div>
  );

  return(<div style={{maxWidth:"var(--lp,900px)",margin:"0 auto",padding:"20px 16px"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,flexWrap:"wrap",margin:"0 0 16px"}}><h2 style={{fontSize:20,fontWeight:700,margin:0}}>🏠 Tableau de bord</h2><BoutonPageDeGardeChantier clients={clients}/></div>

    {onDemandeMateriel&&<button onClick={onDemandeMateriel} style={{width:"100%",display:"flex",alignItems:"center",gap:16,background:"#E8720C",color:"#fff",border:"none",borderRadius:14,padding:"18px 22px",minHeight:96,marginBottom:14,cursor:"pointer",boxShadow:"0 3px 10px rgba(232,114,12,0.35)",textAlign:"left"}}>
      <span style={{fontSize:40,lineHeight:1}}>🛒</span>
      <span style={{display:"flex",flexDirection:"column",gap:4,minWidth:0}}>
        <span style={{fontSize:21,fontWeight:700}}>Matériel à commander</span>
        <span style={{fontSize:13,fontWeight:400,opacity:0.95}}>{demandesMat?.disponible===false?"⚙ Pas encore activé : touchez ici pour terminer l'installation":"Roulements, garnitures, joints, paliers, condensateurs…"}</span>
      </span>
    </button>}

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(170px,1fr))",gap:14,marginBottom:24}}>
      {navPourRole(admin?"admin":"tech").filter(n=>n.id!=="dashboard").map(n=>{
        const sep=n.label.indexOf(" ");const icone=n.label.slice(0,sep);const texte=n.label.slice(sep+1);
        return(<button key={n.id} onClick={()=>onNaviguer(n.id)} style={{background:"#fff",border:"1px solid #E2E6EA",borderRadius:14,padding:"24px 12px",minHeight:118,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:10,cursor:"pointer",boxShadow:"0 2px 6px rgba(0,0,0,0.06)"}}>
          <span style={{fontSize:38,lineHeight:1}}>{icone}</span>
          <span style={{fontSize:16,fontWeight:700,color:"#1A1A2E"}}>{texte}</span>
        </button>);
      })}
    </div>

    {!telephone&&<div style={largeD?{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(520px,1fr))",columnGap:20,alignItems:"start"}:undefined}>
    {rienASignaler&&<div style={{gridColumn:"1 / -1",textAlign:"center",padding:40,color:"#22863A",background:"#F0FFF4",borderRadius:10,border:"1px solid #22863A",fontWeight:600}}>🎉 Rien à signaler — tout est à jour</div>}

    {admin&&alertesCmd.lignes.length>0&&section("⏰ Commandes à passer ("+alertesCmd.lignes.length+")","#D73A49","#FFF5F5",<>
      <div style={{fontSize:12,color:"#6B7280",marginBottom:8}}>{alertesCmd.retard} en retard · {alertesCmd.bientot} à passer bientôt (dossiers de commandes par fournisseur)</div>
      <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:10}}>
        {alertesCmd.lignes.slice(0,8).map(l=>(<div key={l.cle} style={{background:"#fff",border:"1px solid #F4B4BC",borderRadius:10,padding:"8px 12px",fontSize:12}}>
          <strong>{l.fournisseur||"Sans fournisseur"}</strong> — {l.designation} × {l.quantite}{l.chantier?" · "+l.chantier:""}
          <div style={{fontSize:11,color:"#B42318",fontWeight:700}}>{phraseAvantCommande(l.avant)}</div>
        </div>))}
      </div>
      {alertesCmd.lignes.length>8&&<div style={{fontSize:12,color:"#6B7280",marginBottom:10}}>… et {alertesCmd.lignes.length-8} autre{alertesCmd.lignes.length-8>1?"s":""}</div>}
      <button onClick={onVoirMateriel} style={{...S.p1,fontSize:12,padding:"6px 14px"}}>📁 Voir les dossiers →</button>
    </>)}

    {stockBas.length>0&&section("📦 Stock au minimum ("+stockBas.length+")","#E8720C","#FFF8E1",<>
      <div style={{fontSize:12,color:"#6B7280",marginBottom:8}}>Articles dont le stock a atteint le minimum : à commander depuis la page Stock.</div>
      <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:10}}>
        {stockBas.slice(0,8).map(a=>{const q=qteEff(a),mi=miniEff(a),ma=maxiEff(a);return(<div key={a.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,background:"#fff",border:"1px solid "+(q<=0?"#F4B4BC":"#F3D9A8"),borderRadius:6,padding:"8px 10px"}}>
          <div style={{fontSize:12,minWidth:0}}>
            <strong style={{fontFamily:MONO_MAT,overflowWrap:"anywhere"}}>{libelleGroupe(a," + ")}</strong>{a.dimensions?" · "+a.dimensions:""}
            <div style={{fontSize:11,color:"#9CA3AF"}}>mini {mi}{ma!=null?" · maxi "+ma:""}{a.deuxStocks?" · boîte "+a.qteBoite+" + étagère "+a.qteEtagere:a.groupe?" · les 2 réunis":""}</div>
          </div>
          <span style={{fontWeight:700,fontSize:13,whiteSpace:"nowrap",color:q<=0?"#D73A49":"#B45309"}}>{q<=0?"Rupture":"reste "+q}</span>
        </div>);})}
      </div>
      {stockBas.length>8&&<div style={{fontSize:12,color:"#6B7280",marginBottom:10}}>… et {stockBas.length-8} autre{stockBas.length-8>1?"s":""}</div>}
      <button onClick={()=>onNaviguer("stock")} style={{...S.p1,fontSize:12,padding:"6px 14px"}}>🗃 Voir dans Stock →</button>
    </>)}

    {(nbMat>0||listeDEReco.length>0)&&section("🔧 Matériel ("+(nbMat+piecesAReco.length)+")","#1B4F8A","#EEF4FF",<>
      <div style={{fontSize:12,color:"#6B7280",marginBottom:8}}>{nbMat-nbMatRenouveler+piecesAReco.length} à commander · {nbMatRenouveler} à renouveler</div>
      {nbMat>0&&<div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:10}}>
        {matAffichees.map(l=><LigneMateriel key={l.id} l={l} mode="dash"/>)}
      </div>}
      {nbMat>matAffichees.length&&<div style={{fontSize:12,color:"#6B7280",marginBottom:10}}>… et {nbMat-matAffichees.length} autre{nbMat-matAffichees.length>1?"s":""} ligne{nbMat-matAffichees.length>1?"s":""}</div>}
      {listeDEReco.length>0&&<div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:10}}>
        {listeDEReco.map(d=>{
          const ficheLiee=fichesParDe[(d.de||"").trim().toLowerCase()];
          return(<div key={d.de} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,background:"#fff",border:"1px solid #E2E6EA",borderRadius:10,padding:"10px 12px"}}>
            <div style={{fontSize:12,minWidth:0}}>
              <strong>{d.de||"—"}</strong> — {d.client||"—"}
              <div style={{fontSize:11,color:"#9CA3AF"}}>{d.n} pièce{d.n>1?"s":""} à commander (fiche atelier)</div>
            </div>
            {ficheLiee&&<button onClick={()=>onOuvrirFiche(ficheLiee)} style={{...S.p2,fontSize:11,padding:"5px 10px",whiteSpace:"nowrap"}}>📂 Ouvrir</button>}
          </div>);
        })}
      </div>}
      <button onClick={onVoirMateriel} style={{...S.p1,fontSize:12,padding:"6px 14px"}}>🔧 Voir et traiter dans {NOM_ONGLET_MATERIEL} →</button>
    </>)}

    {fichesUrgentes.length>0&&section("🔴 Fiches urgentes ("+fichesUrgentes.length+")","#D73A49","#FFF5F5",
      fichesUrgentes.map(({f,urgence})=>ligneFiche(f,urgence.label+" — "+urgence.texte))
    )}

    {fichesRapides.length>0&&section("🟡 À faire rapidement ("+fichesRapides.length+")","#CA8A04","#FFFBEB",
      fichesRapides.map(({f,urgence})=>ligneFiche(f,urgence.label+" — "+urgence.texte))
    )}

    {devisEnAttente.length>0&&section("⚠ Devis en attente ("+devisEnAttente.length+")","#E8720C","#FFF8E1",
      devisEnAttente.map(f=>ligneFiche(f,"Devis à préparer"))
    )}

    {commandesAlerte>0&&section("📦 Commandes fournisseurs","#D73A49","#FFF5F5",<>
      <div style={{fontSize:12,color:"#6B7280",marginBottom:8}}>{commandesResume.retard} en retard · {commandesResume.aCompleter} à compléter</div>
      <button onClick={()=>onNaviguer("commandes")} style={{...S.p1,fontSize:12,padding:"6px 14px"}}>📦 Voir le suivi des commandes →</button>
    </>)}

    <SectionArchivage archivage={archivage} admin={admin} fiches={fiches} section={section} onExporter={exporterFiche} onDejaExporte={dejaExporte} occupeExport={exportBusy}/>
    </div>}
  </div>);
}

// ─── PAGE PLANNING KANBAN ───────────────────────────────────────────────
// Colonnes « fantômes » du planning (demande du 28/10/2026) : cachées d'office, un bouton « Afficher … » les montre (le choix vaut le temps de la visite du planning).
// Pour tout le monde : « Devis envoyé » (colonne créée dans la Maintenance, repérée par son nom) ; pour les techniciens : en plus « Devis » et « En commande ».
// La case « Masquée par défaut » de la Maintenance (statut.masque) cache toujours la colonne, pour tous les profils.
const sansAccentMin=t=>String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const FANTOMES_TECHNICIEN=["Devis","En_commande"];
function colonneFantome(st,profil){
  if(/^devis envoy/.test(sansAccentMin(st.label)))return true;
  return profil==="tech"&&FANTOMES_TECHNICIEN.includes(st.id);
}
function PagePlanning({fiches,clients,onOuvrirFiche,onStatutChange:onStatutFiche,onNouvelleFiche}){
  const [filtTech,setFiltTech]=useState("tous");const [showTermine,setShowTermine]=useState(false);const [showAbandonne,setShowAbandonne]=useState(false);
  const [montres,setMontres]=useState({});const [infoMasque,setInfoMasque]=useState(""); // colonnes « masquées par défaut » (Maintenance) affichées à la demande ; message après un rangement dans l'une d'elles
  const [recherche,setRecherche]=useState("");
  const [dragId,setDragId]=useState(null);const [dragOver,setDragOver]=useState(null);
  const [delaisMap,setDelaisMap]=useState({});
  // chantiers « sans fiche » : seulement dans le planning (planningLibre.js)
  const lecture=React.useContext(LectureCtx);
  const ctxP=React.useContext(PersonneCtx);const moiP=ctxP&&ctxP.moi;
  const [agenda,setAgenda]=useState({});const [programmer,setProgrammer]=useState(null); // événements Google Agenda programmés {id de carte: [...]} ; fenêtre « Programmer » ouverte
  useEffect(()=>{let vivant=true;lireAgenda().then(a=>{if(vivant)setAgenda(a);}).catch(()=>{});return()=>{vivant=false;};},[]);
  // « Retirer » : une entrée supprimée dans Google s'enlève de la carte (rien à supprimer dans Google)
  function retirerAgenda(idCarte,idEntree){modifierAgendaGoogle(a=>({...a,[idCarte]:(a[idCarte]||[]).filter(x=>x.id!==idEntree)})).then(setAgenda).catch(()=>{});}
  const [aide,setAide]=useState(null); // fiche dont l'« Aide au devis » est ouverte
  const [libres,setLibres]=useState([]);const [erreurLibre,setErreurLibre]=useState("");
  const [formLibre,setFormLibre]=useState(null);const [enregLibre,setEnregLibre]=useState(false);
  useEffect(()=>{let vivant=true;lirePlanningLibre().then(l=>{if(vivant){setLibres(l);setErreurLibre("");}}).catch(e=>{if(vivant)setErreurLibre(e.message);});return()=>{vivant=false;};},[]);
  async function changerLibres(modifier){
    try{const l=await modifierPlanningLibre(modifier);setLibres(l);setErreurLibre("");return true;}
    catch(e){setErreurLibre("Enregistrement impossible : "+e.message);return false;}
  }
  // une carte « sans fiche » change de colonne dans la liste du planning, une fiche dans la base des fiches
  const masquesPerso=STATUTS_CHANTIER.filter(x=>(x.masque||colonneFantome(x,moiP&&moiP.profil))&&x.id!=="Termine"&&x.id!=="Abandonne"); // colonnes cachées d'office : case « Masquée par défaut » de la Maintenance, « Devis envoyé » pour tous, « Devis » et « En commande » pour les techniciens
  function onStatutChange(id,statut){
    const cachee=masquesPerso.find(x=>x.id===statut);
    if(cachee&&!montres[cachee.id]){setInfoMasque("Carte rangée dans « "+cachee.label+" » : cette colonne est masquée, touchez « Afficher "+cachee.label+" » pour la voir.");setTimeout(()=>setInfoMasque(""),8000);}
    if(estIdLibre(id)){const avant=libres;setLibres(l=>l.map(e=>e.id===id?{...e,statut}:e));changerLibres(l=>l.map(e=>e.id===id?{...e,statut}:e)).then(ok=>{if(!ok)setLibres(avant);});}
    else onStatutFiche(id,statut);
  }
  async function enregistrerLibre(e){
    setEnregLibre(true);
    const ok=await changerLibres(l=>e.id?l.map(x=>x.id===e.id?{...x,...e}:x):[...l,{...e,id:nouvelIdLibre(),cree:new Date().toISOString(),par:nomCourt(moiP)}]);
    setEnregLibre(false);
    if(ok)setFormLibre(null);
  }
  function supprimerLibre(e){changerLibres(l=>l.filter(x=>x.id!==e.id));}
  useEffect(()=>{
    if(!fiches.length){setDelaisMap({});return;}
    const ids=fiches.map(f=>f.id).join(",");
    db.get("fiche_valeurs","?fiche_id=in.("+ids+")&champ_id=in.(date_entree,delai_valeur,delai_unite,delai_date,delai_echeance,devis_necessaire,bon_commande_recu,echeance_fin)").then(rows=>{
      if(!Array.isArray(rows))return;
      const m={};
      rows.forEach(r=>{if(!m[r.fiche_id])m[r.fiche_id]={};m[r.fiche_id][r.champ_id]=r.valeur;});
      setDelaisMap(m);
    }).catch(()=>{});
  },[fiches.map(f=>f.id).join(",")]);
  const rq=recherche.trim().toLowerCase();
  const fichesFilt=fiches.filter(f=>{
    const matchTech=filtTech==="tous"||(f.tech_entree||"")==filtTech;
    const matchQ=!rq||(f.de||"").toLowerCase().includes(rq)||(f.client||"").toLowerCase().includes(rq)||(f.materiel||"").toLowerCase().includes(rq);
    return matchTech&&matchQ;
  });
  const parStatut={};STATUTS_CHANTIER.forEach(s=>{parStatut[s.id]=[];});
  fichesFilt.forEach(f=>{const sid=f.statut_chantier||"A_demonter";if(parStatut[sid])parStatut[sid].push(f);});
  // chantiers sans fiche (pas de technicien : masqués quand on filtre sur un technicien) ; colonne inconnue (retirée par la Maintenance) = première colonne
  libres.filter(e=>filtTech==="tous"&&(!rq||[e.de,e.client,e.description,e.contact].some(x=>String(x||"").toLowerCase().includes(rq)))).forEach(e=>{const sid=parStatut[e.statut]?e.statut:STATUTS_CHANTIER[0].id;parStatut[sid].push({...e,libre:true});});
  // En recherche : on affiche toutes les colonnes qui ont un résultat, y compris Terminé/Abandonné
  // même masqués, pour retrouver un N° de chantier n'importe où. Sans recherche, comportement normal.
  const statuts=rq
    ?STATUTS_CHANTIER.filter(s=>(parStatut[s.id]||[]).length>0)
    :(()=>{let s=STATUTS_CHANTIER;if(!showTermine)s=s.filter(x=>x.id!=="Termine");if(!showAbandonne)s=s.filter(x=>x.id!=="Abandonne");return s.filter(x=>!masquesPerso.includes(x)||montres[x.id]);})();
  const devisCount=(parStatut["Devis"]||[]).filter(x=>!x.libre).length;
  const techs=[...new Set(fiches.map(f=>f.tech_entree).filter(Boolean))];

  function handleDragStart(e,ficheId){
    setDragId(ficheId);
    e.dataTransfer.effectAllowed="move";
    e.dataTransfer.setData("text/plain",ficheId);
  }
  function handleDragOver(e,statutId){
    e.preventDefault();e.dataTransfer.dropEffect="move";
    setDragOver(statutId);
  }
  // Le statut n'est écrit que si la carte change vraiment de colonne : le réécrire à l'identique depuis un écran en retard annulait un changement fait ailleurs.
  function deposer(id,statutId){
    const origine=Object.keys(parStatut).find(k=>parStatut[k].some(x=>x.id===id));
    if(id&&statutId&&origine&&statutId!==origine)onStatutChange(id,statutId);
  }
  function handleDrop(e,statutId){
    e.preventDefault();
    deposer(dragId,statutId);
    setDragId(null);setDragOver(null);
  }
  function handleDragEnd(){setDragId(null);setDragOver(null);}

  // Au doigt (tablette, téléphone) : seule la poignée ⠿ d'une carte la déplace (PoigneeCarte). Toucher la carte ailleurs ou faire défiler ne change rien.
  function handleTouchStart(ficheId){setDragId(ficheId);}
  function handleTouchEnd(e,ficheId){
    const touch=e.changedTouches[0];
    const col=document.elementFromPoint(touch.clientX,touch.clientY)?.closest("[data-statut]");
    if(col)deposer(ficheId,col.getAttribute("data-statut"));
    handleDragEnd();
  }

  return(<div style={{maxWidth:"var(--lp,1200px)",margin:"0 auto",padding:"20px 16px"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16,flexWrap:"wrap",gap:8}}>
      <div style={{display:"flex",alignItems:"center",gap:12}}>
        <h2 style={{fontSize:20,fontWeight:700,margin:0}}>Planning atelier</h2>
        {devisCount>0&&<span style={{background:"#FFF8E1",color:"#E8720C",fontSize:12,padding:"3px 10px",borderRadius:20,fontWeight:600}}>⚠ {devisCount} devis en attente</span>}
      </div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
        {onNouvelleFiche&&<button onClick={onNouvelleFiche} style={{...S.p1,fontSize:12,padding:"6px 12px"}}>➕ Nouvelle fiche</button>}
        {!lecture&&<button onClick={()=>setFormLibre({id:"",de:"",client:"",description:"",contact:"",statut:STATUTS_CHANTIER[0].id})} style={{...S.p2,fontSize:12,padding:"5px 12px"}}>📌 Ajouter au planning (sans fiche)</button>}
        <input value={recherche} onChange={e=>setRecherche(e.target.value)} placeholder="🔍 Client, N° DE, lieu..." style={{...S.inp,width:170}}/>
        <select value={filtTech} onChange={e=>setFiltTech(e.target.value)} style={{...S.sel,width:130}}>
          <option value="tous">Tous</option>
          {techs.map(t=><option key={t} value={t}>{t}</option>)}
        </select>
        <button onClick={()=>setShowTermine(!showTermine)} style={{...S.p2,fontSize:12,padding:"5px 12px"}}>{showTermine?"Masquer Terminé":"Afficher Terminé"}</button>
        <button onClick={()=>setShowAbandonne(!showAbandonne)} style={{...S.p2,fontSize:12,padding:"5px 12px",color:"#9B59B6",borderColor:"#9B59B6"}}>{showAbandonne?"Masquer Abandonné":"Afficher Abandonné"}</button>
        {masquesPerso.map(s=><button key={s.id} onClick={()=>setMontres(m=>({...m,[s.id]:!m[s.id]}))} style={{...S.p2,fontSize:12,padding:"5px 12px",color:s.color,borderColor:s.color}}>{montres[s.id]?"Masquer":"Afficher"} {s.label} ({(parStatut[s.id]||[]).length})</button>)}
      </div>
    </div>
    {infoMasque&&<div role="status" style={{background:"#EEF4FF",border:"1px solid #AFC6E6",color:"#1B4F8A",borderRadius:8,padding:"8px 12px",fontSize:13,marginBottom:10}}>{infoMasque}</div>}
    {!lecture&&<SynchroAgenda agenda={agenda} onChange={setAgenda}/>}
    {programmer&&<ProgrammerAgenda cible={programmer.cible} existant={programmer.existant} nomPersonne={moiP?nomCourt(moiP):""} admin={!!(moiP&&moiP.profil==="admin")} onFermer={()=>setProgrammer(null)} onChange={setAgenda}/>}
    {aide&&<AideDevis fiche={{id:aide.id,de:aide.de,client:aide.client,type:aide.type_materiel||"Moteur"}} charger={async()=>{const d=await chargerPourExport(aide);return {valeurs:d.valeurs,commentaires:d.opts.commentaires};}} modele={modeleFiche(aide.type_materiel||"Moteur")} detecter={detecterPieces} onFermer={()=>setAide(null)}/>}
    {erreurLibre&&<div style={{...S.alert,marginBottom:10}}>⚠ Chantiers sans fiche : {erreurLibre}</div>}
    {formLibre&&!lecture&&<FormPlanningLibre key={formLibre.id||"nouveau"} init={formLibre} clients={clients} enCours={enregLibre} onEnregistrer={enregistrerLibre} onAnnuler={()=>setFormLibre(null)}/>}
    {rq
      ?<p style={{fontSize:11,color:"#1B4F8A",margin:"0 0 10px",textAlign:"right"}}>🔍 Résultats dans tous les statuts, y compris ceux normalement masqués</p>
      :<p style={{fontSize:11,color:"#9CA3AF",margin:"0 0 10px",textAlign:"right"}}>💡 Glissez les cartes entre les colonnes pour changer le statut (au doigt : par la poignée ⠿)</p>}
    <div style={{display:"grid",gridTemplateColumns:"repeat("+statuts.length+",1fr)",gap:10,overflowX:"auto"}}>
      {statuts.map(s=>(
        <div key={s.id}
          data-statut={s.id}
          onDragOver={e=>handleDragOver(e,s.id)}
          onDrop={e=>handleDrop(e,s.id)}
          onDragEnd={handleDragEnd}
          style={{background:dragOver===s.id?"#EEF4FF":"#fff",borderRadius:10,border:"1.5px solid "+(dragOver===s.id?"#1B4F8A":"#E2E6EA"),padding:"10px 8px",minHeight:120,transition:"background .15s,border-color .15s"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
            <span style={{fontSize:12,fontWeight:600,color:s.color}}>● {s.label}</span>
            <span style={{fontSize:11,background:"#F5F6F8",border:"1px solid #E2E6EA",borderRadius:20,padding:"1px 8px",color:"#6B7280"}}>{(parStatut[s.id]||[]).length}</span>
          </div>
          {(parStatut[s.id]||[]).length===0&&<p style={{fontSize:12,color:"#9CA3AF",textAlign:"center",padding:"16px 0",margin:0}}>Vide</p>}
          {(parStatut[s.id]||[]).map(f=>f.libre
            ?<CartePlanningLibre key={f.id} e={f} agenda={agenda[f.id]} onProgrammer={(c,x)=>setProgrammer({cible:c,existant:x})} onRetirer={retirerAgenda} onStatutChange={onStatutChange} onDragStart={handleDragStart} onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd} onTouchCancel={handleDragEnd} isDragging={dragId===f.id} onModifier={x=>{setFormLibre(x);window.scrollTo&&window.scrollTo({top:0,behavior:"smooth"});}} onSupprimer={supprimerLibre}/>
            :<CarteKanban key={f.id} f={f} s={s} urgence={delaisMap[f.id]?urgenceInfo(delaisMap[f.id],f.statut_chantier||"A_demonter"):null} agenda={agenda[f.id]} onProgrammer={(c,x)=>setProgrammer({cible:c,existant:x})} onRetirer={retirerAgenda} onOuvrirFiche={onOuvrirFiche} onAide={voitAideDevis(moiP)?setAide:null} onStatutChange={onStatutChange} onDragStart={handleDragStart} onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd} onTouchCancel={handleDragEnd} isDragging={dragId===f.id}/>)}
        </div>
      ))}
    </div>
  </div>);
}
// ─── PLANNING : chantiers sans fiche (voir planningLibre.js) ─────────────────
// Formulaire d'ajout / de modification : description des travaux, client, N° de DE, contact. Ces cartes ne vivent que dans le Planning.
function FormPlanningLibre({init,clients,onEnregistrer,onAnnuler,enCours}){
  const [d,setD]=useState(init);
  const [msg,setMsg]=useState("");
  const noms=(clients||[]).map(c=>typeof c==="string"?c:(c&&c.nom)).filter(Boolean);
  const maj=(k,v)=>setD(p=>({...p,[k]:v}));
  function valider(){
    const client=String(d.client||"").trim(),description=String(d.description||"").trim();
    if(!client){setMsg("Indiquez le nom du client.");return;}
    if(!description){setMsg("Indiquez la description des travaux.");return;}
    setMsg("");
    onEnregistrer({...d,client,description,de:normaliserNumero(d.de,client),contact:String(d.contact||"").trim()});
  }
  return(<div style={{...S.card,border:"1.5px solid #1B4F8A",marginBottom:14}}>
    <p style={{fontSize:14,fontWeight:700,margin:"0 0 4px"}}>{init.id?"Modifier le chantier du planning":"Ajouter un chantier au planning (sans fiche)"}</p>
    <p style={{fontSize:11,color:"#9CA3AF",margin:"0 0 12px"}}>Cette carte apparaît seulement dans le Planning : aucune fiche atelier n'est créée.</p>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:10,marginBottom:10}}>
      <div><label style={S.lbl}>Client *</label><input type="text" list="clients-planning-libre" value={d.client||""} onChange={e=>maj("client",e.target.value)} style={S.inp}/><datalist id="clients-planning-libre">{noms.map(n=><option key={n} value={n}/>)}</datalist></div>
      <div><label style={S.lbl}>N° de DE</label><input type="text" value={d.de||""} onChange={e=>maj("de",e.target.value)} onBlur={()=>maj("de",normaliserNumero(d.de,d.client))} placeholder="Ex : 8040" style={S.inp}/></div>
      <div><label style={S.lbl}>Contact</label><input type="text" value={d.contact||""} onChange={e=>maj("contact",e.target.value)} placeholder="Nom, téléphone…" style={S.inp}/></div>
    </div>
    <div style={{marginBottom:10}}><label style={S.lbl}>Description des travaux *</label><textarea value={d.description||""} onChange={e=>maj("description",e.target.value)} style={{...S.inp,minHeight:70,resize:"vertical",fontFamily:"inherit"}}/></div>
    <div style={{marginBottom:12,maxWidth:260}}><label style={S.lbl}>Colonne du planning</label>
      <select value={d.statut||"A_demonter"} onChange={e=>maj("statut",e.target.value)} style={S.sel}>{STATUTS_CHANTIER.map(st=><option key={st.id} value={st.id}>{st.label}</option>)}</select>
    </div>
    {msg&&<div style={{...S.alert,marginBottom:10}}>{msg}</div>}
    <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
      <button style={S.p1} onClick={valider} disabled={enCours}>{enCours?"💾 ...":"💾 Enregistrer"}</button>
      <button style={S.p2} onClick={onAnnuler} disabled={enCours}>Annuler</button>
    </div>
  </div>);
}

// Déplacement d'une carte du Planning. Souris : on tire la carte entière. Doigt : seulement la poignée ⠿ (le glisser par appui long sur la carte est refusé).
function useGlisserSouris(id,lecture,onDragStart){
  const pointeur=React.useRef("");
  return {draggable:!lecture,
    onPointerDown:ev=>{pointeur.current=ev.pointerType;},
    onDragStart:ev=>{if(lecture||pointeur.current==="touch"){ev.preventDefault();return;}onDragStart(ev,id);}};
}
// Zone tactile élargie sur les marges de l'en-tête de carte (marges négatives : la mise en page ne bouge pas) ; touchAction "none" : la page ne défile pas pendant qu'on tire.
function PoigneeCarte({lecture,onPrise,onPose,onAnnule}){
  return <span data-poignee="" onTouchStart={lecture?undefined:onPrise} onTouchEnd={lecture?undefined:onPose} onTouchCancel={lecture?undefined:onAnnule}
    style={{alignSelf:"stretch",display:"flex",alignItems:"center",margin:"-8px -8px -8px -10px",padding:"8px 8px 8px 10px",fontSize:13,color:"#9CA3AF",cursor:lecture?"default":"grab",touchAction:lecture?"auto":"none",WebkitTouchCallout:"none"}}>⠿</span>;
}
function CartePlanningLibre({e,agenda,onProgrammer,onRetirer,onStatutChange,onDragStart,onTouchStart,onTouchEnd,onTouchCancel,isDragging,onModifier,onSupprimer}){
  const [ouvert,setOuvert]=useState(false);
  const [confirmer,setConfirmer]=useState(false);
  const lecture=React.useContext(LectureCtx);
  const glisser=useGlisserSouris(e.id,lecture,onDragStart);
  return(<div
    {...glisser}
    style={{background:isDragging?"#EEF4FF":"#F8F9FA",border:"1px dashed "+(isDragging?"#1B4F8A":"#9CA3AF"),borderRadius:8,marginBottom:8,cursor:lecture?"default":"grab",opacity:isDragging?0.6:1,transition:"opacity .15s,border-color .15s",userSelect:"none"}}>
    <div style={{display:"flex",alignItems:"center",gap:8,padding:"8px 10px",cursor:"pointer"}} onClick={()=>setOuvert(!ouvert)}>
      <PoigneeCarte lecture={lecture} onPrise={()=>onTouchStart(e.id)} onPose={ev=>onTouchEnd(ev,e.id)} onAnnule={onTouchCancel}/>
      <div style={{flex:1,minWidth:0}}>
        <span style={{fontSize:12,fontWeight:700,color:"#1B4F8A"}}>{e.de||"Sans DE"}</span>
        <span style={{fontSize:12,color:"#1A1A2E",marginLeft:6,fontWeight:500}}>{e.client||"—"}</span>
        <span style={{fontSize:11,color:"#6B7280",marginTop:2,overflow:"hidden",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical"}}>{e.description}</span>
        <span style={{display:"inline-block",fontSize:10,background:"#EEF4FF",color:"#1B4F8A",borderRadius:10,padding:"1px 7px",marginTop:3}}>📌 Sans fiche</span>
        {agenda&&agenda.length>0&&<span style={{display:"inline-block",fontSize:10,background:"#EEF4FF",color:"#1B4F8A",borderRadius:10,padding:"1px 7px",marginTop:3,marginLeft:4}}>📅 {agenda.length>1?agenda.length+" événements":agenda[0].supprime?"⚠ supprimé de l'agenda":libTravail(agenda[0].travail)+" "+String(agenda[0].jour).slice(8,10)+"/"+String(agenda[0].jour).slice(5,7)}</span>}
      </div>
      <span style={{fontSize:13,color:"#9CA3AF"}}>{ouvert?"▲":"▼"}</span>
    </div>
    {ouvert&&<div style={{padding:"8px 10px",borderTop:"1px solid #E2E6EA",background:"#fff"}}>
      <div style={{fontSize:12,color:"#1A1A2E",whiteSpace:"pre-wrap",marginBottom:6}}>{e.description}</div>
      {e.contact&&<div style={{fontSize:11,color:"#4B5563",marginBottom:4}}>👤 {e.contact}</div>}
      <div style={{fontSize:11,color:"#9CA3AF",marginBottom:8}}>Ajouté le {fmt(e.cree)}{e.par?" par "+e.par:""}</div>
      <BlocAgenda cible={{id:e.id,de:e.de,client:e.client,type:"",materiel:e.description,statut:e.statut}} entrees={agenda} lecture={lecture} onProgrammer={onProgrammer} onRetirer={onRetirer}/>
      <select value={e.statut||"A_demonter"} disabled={lecture} onChange={ev=>onStatutChange(e.id,ev.target.value)} style={{...S.sel,marginBottom:8,fontSize:12}}>
        {STATUTS_CHANTIER.map(st=><option key={st.id} value={st.id}>{st.label}</option>)}
      </select>
      {!lecture&&!confirmer&&<div style={{display:"flex",gap:8}}>
        <button onClick={()=>onModifier(e)} style={{flex:1,fontSize:11,padding:"5px",borderRadius:6,border:"1px solid #1B4F8A",background:"#EEF4FF",color:"#1B4F8A",cursor:"pointer",fontWeight:600}}>✏️ Modifier</button>
        <button onClick={()=>setConfirmer(true)} style={{flex:1,fontSize:11,padding:"5px",borderRadius:6,border:"1px solid #D73A49",background:"#FFF5F5",color:"#D73A49",cursor:"pointer",fontWeight:600}}>🗑 Supprimer</button>
      </div>}
      {!lecture&&confirmer&&<div>
        <div style={{fontSize:11,color:"#D73A49",marginBottom:6}}>Supprimer ce chantier du planning ? Cette action est définitive.</div>
        <div style={{display:"flex",gap:8}}>
          <button onClick={()=>onSupprimer(e)} style={{flex:1,fontSize:11,padding:"5px",borderRadius:6,border:"1px solid #D73A49",background:"#D73A49",color:"#fff",cursor:"pointer",fontWeight:600}}>Oui, supprimer</button>
          <button onClick={()=>setConfirmer(false)} style={{flex:1,fontSize:11,padding:"5px",borderRadius:6,border:"1px solid #E2E6EA",background:"#fff",color:"#4B5563",cursor:"pointer",fontWeight:600}}>Non</button>
        </div>
      </div>}
    </div>}
  </div>);
}
// Événements Google Agenda programmés pour une carte du Planning (liste + bouton « Programmer ») ; googleAgenda.js, ProgrammerAgenda.js
function BlocAgenda({cible,entrees,lecture,onProgrammer,onRetirer}){
  const liste=(entrees||[]).slice().sort((a,b)=>(a.jour+a.debut).localeCompare(b.jour+b.debut));
  const jj=j=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(j||"");return m?m[3]+"/"+m[2]:j;};
  if(lecture&&!liste.length)return null;
  return(<div style={{marginBottom:8}}>
    {liste.map(x=>{
      const quand=jj(x.jour)+(x.debut?" "+x.debut+"–"+x.fin:" (journée entière)");
      const titreAuto=titreEvenement({de:cible.de||cible.client,type:cible.type,travail:x.travail});
      const btn={fontSize:11,padding:"3px 8px",borderRadius:6,border:"1px solid #1B4F8A",background:"#fff",color:"#1B4F8A",cursor:"pointer",fontWeight:600};
      // événement supprimé dans Google (relevé par « Synchroniser ») : à reprogrammer ou à retirer de la carte
      if(x.supprime)return <div key={x.id} style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",background:"#FFF5F5",border:"1px solid #F5B5B5",borderRadius:6,padding:"5px 8px",marginBottom:4,fontSize:11,color:"#B42318"}}>
        <span style={{flex:"1 1 150px",minWidth:0,overflowWrap:"anywhere"}}>⚠ Supprimé de l'agenda : <b>{libTravail(x.travail)}</b> · <s>{quand}</s></span>
        {!lecture&&<button type="button" onClick={()=>onProgrammer(cible,x)} style={btn}>📅 Reprogrammer</button>}
        {!lecture&&onRetirer&&<button type="button" onClick={()=>onRetirer(cible.id,x.id)} style={{...btn,color:"#B42318",borderColor:"#B42318"}}>Retirer</button>}
      </div>;
      return <div key={x.id} style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",background:"#EEF4FF",border:"1px solid #AFC6E6",borderRadius:6,padding:"5px 8px",marginBottom:4,fontSize:11,color:"#1B4F8A"}}>
      <span style={{flex:"1 1 150px",minWidth:0,overflowWrap:"anywhere"}}>📅 <b>{libTravail(x.travail)}</b> · {quand}<span style={{color:"#6B7280"}}> · {x.calNom}</span>
        {x.titre&&x.titre!==titreAuto&&<span style={{display:"block",color:"#6B7280"}}>« {x.titre} »</span>}
        {x.majGoogle&&<span style={{display:"block",color:"#6B7280"}}>↻ mis à jour depuis Google le {new Date(x.majGoogle).toLocaleDateString("fr-FR")}</span>}</span>
      {x.lien&&<a href={x.lien} target="_blank" rel="noopener noreferrer" style={{color:"#1B4F8A",fontWeight:600}} onClick={e=>e.stopPropagation()}>ouvrir</a>}
      {!lecture&&<button type="button" onClick={()=>onProgrammer(cible,x)} style={btn}>✏️ Modifier</button>}
    </div>;})}
    {!lecture&&<button type="button" onClick={()=>onProgrammer(cible,null)} style={{width:"100%",fontSize:12,padding:"7px",borderRadius:6,border:"1px solid #1B4F8A",background:"#fff",color:"#1B4F8A",cursor:"pointer",fontWeight:700,minHeight:36}}>📅 Programmer dans l'agenda</button>}
  </div>);
}
function CarteKanban({f,s,urgence,agenda,onProgrammer,onRetirer,onOuvrirFiche,onAide,onStatutChange,onDragStart,onTouchStart,onTouchEnd,onTouchCancel,isDragging}){
  const [ouvert,setOuvert]=useState(false);
  const lecture=React.useContext(LectureCtx);
  const glisser=useGlisserSouris(f.id,lecture,onDragStart);
  return(<div
    {...glisser}
    style={{background:isDragging?"#EEF4FF":"#F8F9FA",border:"1px solid "+(isDragging?"#1B4F8A":"#E2E6EA"),borderRadius:8,marginBottom:8,cursor:"grab",opacity:isDragging?0.6:1,transition:"opacity .15s,border-color .15s",userSelect:"none"}}>
    {urgence&&<div style={{height:4,borderRadius:"8px 8px 0 0",background:urgence.color}}/>}
    {/* « 🔒 nom » sur toute la largeur de la carte : un long nom passe à la ligne au lieu d'élargir la colonne */}
    <div style={{width:0,minWidth:"100%",boxSizing:"border-box",padding:"0 6px"}} onClick={()=>setOuvert(!ouvert)}><BadgeVerrou id={f.id} style={{display:"block",maxWidth:"100%",boxSizing:"border-box",textAlign:"center",whiteSpace:"normal",overflowWrap:"break-word",borderRadius:8,padding:"2px 4px",marginTop:6,marginRight:0}}/></div>
    <div style={{display:"flex",alignItems:"center",gap:8,padding:"8px 10px",cursor:"pointer"}} onClick={()=>setOuvert(!ouvert)}>
      <PoigneeCarte lecture={lecture} onPrise={()=>onTouchStart(f.id)} onPose={ev=>onTouchEnd(ev,f.id)} onAnnule={onTouchCancel}/>
      <div style={{flex:1,minWidth:0}}>
        <span style={{fontSize:12,fontWeight:700,color:"#1B4F8A"}}>{f.de}</span>
        <span style={{fontSize:12,color:"#1A1A2E",marginLeft:6,fontWeight:500}}>{f.client||"—"}</span>
        {urgence&&<span style={{display:"block",fontSize:10,fontWeight:700,color:urgence.color,marginTop:2}}>● {urgence.label}</span>}
        {agenda&&agenda.length>0&&<span style={{display:"inline-block",fontSize:10,background:"#EEF4FF",color:"#1B4F8A",borderRadius:10,padding:"1px 7px",marginTop:3}}>📅 {agenda.length>1?agenda.length+" événements":agenda[0].supprime?"⚠ supprimé de l'agenda":libTravail(agenda[0].travail)+" "+String(agenda[0].jour).slice(8,10)+"/"+String(agenda[0].jour).slice(5,7)}</span>}
      </div>
      <span style={{fontSize:13,color:"#9CA3AF"}}>{ouvert?"▲":"▼"}</span>
    </div>
    {ouvert&&<div style={{padding:"8px 10px",borderTop:"1px solid #E2E6EA",background:"#fff"}}>
      <div style={{fontSize:11,color:"#6B7280",marginBottom:4}}>{f.materiel||"Moteur"}</div>
      <div style={{fontSize:11,color:"#9CA3AF",marginBottom:8}}>Entrée le {fmt(f.created_at)}</div>
      {urgence&&<div style={{fontSize:11,fontWeight:600,color:urgence.color,background:urgence.bg,borderRadius:6,padding:"5px 8px",marginBottom:8}}>{urgence.label} — {urgence.texte}{urgence.jours>0?" (dans "+urgence.jours+" jour"+(urgence.jours>1?"s":"")+" ouvré"+(urgence.jours>1?"s":"")+")":" (aujourd'hui ou dépassée)"}</div>}
      <BlocAgenda cible={{id:f.id,de:f.de,client:f.client,type:f.type_materiel||"Moteur",materiel:f.materiel,statut:f.statut_chantier}} entrees={agenda} lecture={lecture} onProgrammer={onProgrammer} onRetirer={onRetirer}/>
      <select value={f.statut_chantier||"A_demonter"} disabled={lecture} onChange={e=>onStatutChange(f.id,e.target.value)} style={{...S.sel,marginBottom:8,fontSize:12}}>
        {STATUTS_CHANTIER.map(st=><option key={st.id} value={st.id}>{st.label}</option>)}
      </select>
      <button onClick={()=>onOuvrirFiche(f)} style={{width:"100%",fontSize:11,padding:"5px",borderRadius:6,border:"1px solid #1B4F8A",background:"#EEF4FF",color:"#1B4F8A",cursor:"pointer",fontWeight:600}}>{lecture?"👁 Voir l'aperçu":"📂 Ouvrir la fiche"}</button>
      {onAide&&<button type="button" onClick={()=>onAide(f)} style={{width:"100%",fontSize:11,padding:"5px",borderRadius:6,border:"1px solid #E8720C",background:"#FFF8E1",color:"#8A4B00",cursor:"pointer",fontWeight:700,marginTop:6,minHeight:36}}>🧾 Aide au devis</button>}
    </div>}
  </div>);
}

// ─── PAGE ACCUEIL EXPLORATEUR ───────────────────────────────────────────

// ─── FICHE ITEM (niveau 3 : Lieu/Identification) ────────────────────────
// « 🔒 nom » sur une fiche ouverte en ce moment par quelqu'un d'autre (verrouFiche.js) : on peut quand même l'ouvrir, en lecture seule
function BadgeVerrou({id,style}){
  const m=useVerrous();const o=m[id];
  if(!o||o.d===idAppareil())return null;
  return <span title={"En cours de modification par "+o.p} style={{display:"inline-block",maxWidth:130,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",verticalAlign:"middle",marginRight:6,fontSize:11,fontWeight:700,padding:"1px 8px",borderRadius:12,background:"#FFF8E1",color:"#8A4B00",border:"1px solid #E8720C",...style}}>🔒 {o.p}</span>;
}
function FicheItem({f,onOpen,onApercu,onDelete,onStatutChange,categories,onDupliquer}){
  const lecture=React.useContext(LectureCtx);
  const [ouvert,setOuvert]=useState(false);
  const [photos,setPhotos]=useState([]);
  const [loadingP,setLoadingP]=useState(false);
  const [confirmSupprPhotos,setConfirmSupprPhotos]=useState(false);
  const [confirmSupprFiche,setConfirmSupprFiche]=useState(false);
  const [garderSuivi,setGarderSuivi]=useState(true); // fiche cheminée : garder sa ligne dans le suivi des cheminées à la suppression
  const [ajoutPhoto,setAjoutPhoto]=useState(false);
  const [catPhoto,setCatPhoto]=useState("");
  const [uploadEnCours,setUploadEnCours]=useState(false);
  const [photoASuppr,setPhotoASuppr]=useState(null);const [supprEnCours,setSupprEnCours]=useState(false);
  const [survolDepot,depotProps]=useDepotImages(fs=>deposerPhotos(fs));
  const legendes=useLegendes("fiche_valeurs",ouvert?f.id:null);const [vue,setVue]=useState(null);
  const ch=cheminFiche({client:f.client,de:f.de,materiel_lieu:f.materiel});
  const st=statutInfo(f.statut_chantier);

  async function toggle(){
    if(!ouvert&&photos.length===0){
      setLoadingP(true);
      try{const p=await db.get("fiche_photos","?fiche_id=eq."+f.id+"&order=created_at");
      if(Array.isArray(p))setPhotos(p.map(pp=>({...pp,url:db.photoUrl(pp.storage_path)})));}
      catch(e){}finally{setLoadingP(false);}
    }
    setOuvert(!ouvert);
  }

  async function supprimerPhotos(){
    try{await supprimerPhotosDeFiche("fiche_photos",f.id);setPhotos([]);setConfirmSupprPhotos(false);}
    catch(e){alert("Erreur: "+e.message);}
  }

  async function supprimerFiche(){
    const prise=await verrouDeAutrui(f.id);
    if(prise){alert("Impossible de supprimer : cette fiche est en cours de modification par "+prise.p+".");setConfirmSupprFiche(false);return;}
    if(f.type_materiel===TYPE_CHEMINEE&&garderSuivi){
      try{await conserverLigneCheminee(f,"");}
      catch(e){alert("La ligne n'a pas pu être gardée dans le suivi des cheminées ("+e.message+"). La fiche n'est pas supprimée.");return;}
    }
    try{
      await supprimerPhotosDeFiche("fiche_photos",f.id);
      await db.del("fiche_valeurs","?fiche_id=eq."+f.id);
      await db.del("suivi_pieces","?fiche_id=eq."+f.id);
      await db.del("fiche_historique","?fiche_id=eq."+f.id);
      await db.del("fiches","?id=eq."+f.id);
      if(f.type_materiel===TYPE_CHEMINEE){try{await supprimerMouvementsRailFiche(f.id);}catch(e){/* sans effet */}}
      onDelete(f.id);
    }catch(e){alert("Erreur: "+e.message);}
  }

  async function envoyerFichierPhoto(file,i){
    const ext=file.name.split(".").pop();
    const slug=catPhoto.toLowerCase().replace(/[^a-z0-9]/g,"_");
    const path=ch.chemin+"/"+slug+"_"+Date.now()+(i?"_"+i:"")+"."+ext;
    await db.uploadPhoto(path,file);
    const rec=await db.post("fiche_photos",{fiche_id:f.id,storage_path:path,nom_fichier:file.name,categorie_nom:catPhoto,categorie_slug:((categories||[]).find(c=>c.nom===catPhoto)||{}).slug||slugCat(catPhoto),etape:""});
    if(!(rec&&rec[0])){await db.deleteFile(path);throw new Error("La photo n'a pas pu être rattachée à la fiche.");}
    setPhotos(prev=>[...prev,{...rec[0],url:db.photoUrl(path)}]);
    legendes.demander({...rec[0],url:db.photoUrl(path)});
  }
  async function deposerPhotos(fs){
    if(!ajoutPhoto||!catPhoto){alert("Ouvrez « Ajouter photo », choisissez une catégorie, puis glissez la photo.");return;}
    setUploadEnCours(true);
    try{for(let i=0;i<fs.length;i++)await envoyerFichierPhoto(fs[i],i);setAjoutPhoto(false);setCatPhoto("");}catch(err){alert("Erreur upload: "+err.message);}
    setUploadEnCours(false);
  }
  async function supprimerUnePhoto(){
    const p=photoASuppr;if(!p)return;setSupprEnCours(true);
    try{await supprimerPhotoEnBase(p,"fiche_photos",f.id);setPhotos(prev=>prev.filter(x=>x!==p));setPhotoASuppr(null);}catch(err){alert("Erreur: "+err.message);}
    setSupprEnCours(false);
  }

  async function handleZip(){
    // Charger les photos si pas encore fait
    let phots=photos;
    if(phots.length===0){
      try{const p=await db.get("fiche_photos","?fiche_id=eq."+f.id+"&order=created_at");
      if(Array.isArray(p)){phots=p.map(pp=>({...pp,url:db.photoUrl(pp.storage_path)}));setPhotos(phots);}}
      catch(e){}
    }
    // Télécharger même sans photos — mêmes données que l'aperçu (la colonne created_at n'existe pas dans fiche_valeurs : l'ancien tri vidait toutes les valeurs)
    const d=await chargerPourExport(f,phots);
    await telechargerZip(d.photos,d.valeurs,ch.chemin.replace(/\//g,"_")||f.de,d.opts);
  }

  return(<LegendesCtx.Provider value={legendes}><div style={{marginLeft:20,marginBottom:6,borderLeft:"2px solid #E2E6EA",paddingLeft:12}}>
    {/* En-tête lieu/identification */}
    <div style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer",padding:"8px 10px",background:"#fff",borderRadius:8,border:"1px solid #E2E6EA"}} onClick={toggle}>
      <span style={{fontSize:15}}>{ouvert?"📂":"📁"}</span>
      <div style={{flex:1,minWidth:0}}>
        <p style={{margin:0,fontSize:13,fontWeight:600,color:"#1B4F8A",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{f.materiel||"Sans identification"}</p>
        <p style={{margin:0,fontSize:11,color:"#9CA3AF"}}>{fmt(f.created_at)}</p>
      </div>
      <BadgeVerrou id={f.id}/>
      <span style={{fontSize:11,fontWeight:600,padding:"2px 8px",borderRadius:12,whiteSpace:"nowrap",background:st.bg,color:st.color}}>{st.label}</span>
      <span style={{fontSize:13,color:"#9CA3AF"}}>{ouvert?"▲":"▼"}</span>
    </div>

    {ouvert&&<div style={{padding:"10px 12px",background:"#fff",borderRadius:"0 0 8px 8px",border:"1px solid #E2E6EA",borderTop:"none"}}>
      {/* Statut */}
      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10,padding:"6px 10px",background:"#F8F9FA",borderRadius:6}}>
        <span style={{fontSize:12,fontWeight:600,color:"#6B7280",flexShrink:0}}>Statut :</span>
        <select value={f.statut_chantier||"A_demonter"} disabled={lecture} onChange={e=>onStatutChange(f.id,e.target.value)} style={{...S.sel,flex:1,fontSize:12}}>
          {STATUTS_CHANTIER.map(st2=><option key={st2.id} value={st2.id}>{st2.label}</option>)}
        </select>
      </div>

      {/* Actions */}
      <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>
        {!lecture&&<button onClick={()=>onOpen(f)} style={{...S.p1,fontSize:12,padding:"6px 12px"}}>📝 Ouvrir fiche</button>}<button onClick={()=>{onApercu(f);}} style={{...S.p2,fontSize:12,padding:"6px 12px"}}>👁 Aperçu</button>{!lecture&&<button onClick={()=>onDupliquer&&onDupliquer(f)} style={{...S.p2,fontSize:12,padding:"6px 12px"}}>📋 Dupliquer</button>}
        <button onClick={handleZip} style={{...S.p2,fontSize:12,padding:"6px 12px"}}>📥 ZIP + PDF</button>
        {!lecture&&<button onClick={()=>setAjoutPhoto(!ajoutPhoto)} style={{...S.p2,fontSize:12,padding:"6px 12px",color:"#22863A",borderColor:"#22863A"}}>📷 Ajouter photo</button>}
        {!lecture&&<button onClick={()=>setConfirmSupprPhotos(true)} style={{...S.p2,fontSize:12,padding:"6px 12px",color:"#E8720C",borderColor:"#E8720C"}}>🗑 Suppr. photos</button>}
        {!lecture&&<button onClick={()=>setConfirmSupprFiche(true)} style={{...S.pDanger,fontSize:12,padding:"6px 12px"}}>🗑 Suppr. fiche</button>}
      </div>

      {/* Ajout photo */}
      {ajoutPhoto&&<div {...depotProps} style={{background:"#F0FFF4",border:"1px solid #22863A",borderRadius:8,padding:"10px 12px",marginBottom:10,...styleDepot(survolDepot)}}>
        <div style={{fontSize:12,fontWeight:600,color:"#22863A",marginBottom:8}}>📷 Ajouter une photo{avecSouris()&&<span style={{fontWeight:400,color:"#6B7280"}}> — ou glissez-déposez la photo ici (après avoir choisi la catégorie)</span>}</div>
        <select value={catPhoto} onChange={e=>setCatPhoto(e.target.value)} style={{...S.sel,marginBottom:8,fontSize:12}}>
          <option value="">— Choisir une catégorie</option>
          {categoriesDuType(categories,f.type_materiel||"Moteur").map(c=><option key={c.nom} value={c.nom}>{c.nom}</option>)}
        </select>
        {catPhoto&&<div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"flex-start"}}>
          <SourcesPhoto occupe={uploadEnCours} onFichiers={deposerPhotos} styleBouton={S.p2}/>
          <button onClick={()=>{setAjoutPhoto(false);setCatPhoto("");}} style={{...S.p2,fontSize:12}}>Annuler</button>
        </div>}
      </div>}

      {/* Confirmations */}
      {confirmSupprPhotos&&<div style={{background:"#FFF8E1",border:"1px solid #E8720C",borderRadius:8,padding:"10px 12px",marginBottom:10}}>
        <p style={{fontSize:12,fontWeight:700,color:"#E8720C",margin:"0 0 6px"}}>⚠️ Supprimer les photos ?</p>
        <p style={{fontSize:11,color:"#6B7280",margin:"0 0 10px"}}>La fiche et toutes les données sont conservées.</p>
        <div style={{display:"flex",gap:8}}>
          <button onClick={supprimerPhotos} style={{...S.p1,fontSize:12,background:"#E8720C"}}>✅ Confirmer</button>
          <button onClick={()=>setConfirmSupprPhotos(false)} style={{...S.p2,fontSize:12}}>Annuler</button>
        </div>
      </div>}
      {confirmSupprFiche&&<div style={{background:"#FFF5F5",border:"1px solid #D73A49",borderRadius:8,padding:"10px 12px",marginBottom:10}}>
        <p style={{fontSize:12,fontWeight:700,color:"#D73A49",margin:"0 0 6px"}}>⚠️ Supprimer toute la fiche ?</p>
        <p style={{fontSize:11,color:"#6B7280",margin:"0 0 10px"}}>Irréversible — fiche, données, photos et historique supprimés.</p>
        {f.type_materiel===TYPE_CHEMINEE&&<label style={{display:"flex",alignItems:"center",gap:8,fontSize:12,margin:"0 0 10px",cursor:"pointer"}}><input type="checkbox" checked={garderSuivi} onChange={e=>setGarderSuivi(e.target.checked)}/> Garder la ligne dans le suivi des cheminées (N° DV, cheminée, moteur, engin / loco, gravures)</label>}
        <div style={{display:"flex",gap:8}}>
          <button onClick={supprimerFiche} style={{...S.pDanger,fontSize:12}}>🗑 Oui, tout supprimer</button>
          <button onClick={()=>setConfirmSupprFiche(false)} style={{...S.p2,fontSize:12}}>Annuler</button>
        </div>
      </div>}

      {/* Photos */}
      {loadingP&&<div style={{fontSize:12,color:"#9CA3AF",textAlign:"center",padding:8}}>Chargement…</div>}
      <ConfirmerSuppressionPhoto photo={photoASuppr} occupe={supprEnCours} onConfirmer={supprimerUnePhoto} onAnnuler={()=>setPhotoASuppr(null)} styleBouton={S.p2} styleBoutonDanger={S.pDanger}/>
      {photos.length>0&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(72px,1fr))",gap:6,marginTop:6}}>
        {photos.map((p,i)=>(
          <div key={i} style={{position:"relative",cursor:"pointer"}} onClick={()=>setVue(i)}>
            {!lecture&&<CroixPhoto onClick={()=>setPhotoASuppr(p)}/>}
            <img src={p.url} alt={p.categorie_nom||""} style={{width:"100%",aspectRatio:"1",objectFit:"cover",borderRadius:6,border:"1px solid #E2E6EA"}}/>
            {p.categorie_nom&&<div style={{position:"absolute",bottom:0,left:0,right:0,background:"rgba(0,0,0,0.6)",color:"#fff",fontSize:8,padding:"2px 3px",borderRadius:"0 0 6px 6px",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.categorie_nom}</div>}
          </div>
        ))}
      </div>}
      {!loadingP&&photos.length===0&&<div style={{fontSize:12,color:"#9CA3AF",textAlign:"center",padding:8}}>Aucune photo — utilisez "Ajouter photo" ou prenez des photos dans la fiche</div>}
    </div>}
  </div>
  {vue!==null&&photos.length>0&&<Visionneuse photos={photos} index={vue} onIndex={setVue} onFermer={()=>setVue(null)} lecture={lecture}/>}
  <FenetreLegende L={legendes} Dictee={BoutonDictee}/>
  </LegendesCtx.Provider>);
}

// ─── DOSSIER DE (niveau 2) ───────────────────────────────────────────────
function DossierDE({de,client,cible,fiches,onOpen,onApercu,onDelete,onStatutChange,categories,onDupliquer}){
  const vise=!!cible&&cible.client===client&&cible.de===de; // arrivé depuis la liste des fiches : ce dossier s'ouvre tout seul
  const [ouvert,setOuvert]=useState(vise);
  const ref=useRef(null);
  useEffect(()=>{if(vise&&ref.current&&ref.current.scrollIntoView)ref.current.scrollIntoView({block:"center"});},[]);
  return(<div ref={ref} style={{marginLeft:16,marginBottom:6,borderLeft:"2px solid #D6E4F7",paddingLeft:12}}>
    <div onClick={()=>setOuvert(!ouvert)} style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer",padding:"8px 12px",background:"#EEF4FF",borderRadius:8,border:"1px solid #D6E4F7"}}>
      <span style={{fontSize:15}}>{ouvert?"📂":"📁"}</span>
      <span style={{fontSize:13,fontWeight:700,color:"#1B4F8A",flex:1}}>{de}</span>
      {fiches.length===1&&<button type="button" onClick={e=>{e.stopPropagation();onOpen(fiches[0]);}} title="Ouvrir la fiche directement" style={{...S.p2,fontSize:11,padding:"3px 10px",minHeight:0}}>📄 Fiche</button>}
      <span style={{fontSize:11,color:"#6B7280",background:"#fff",padding:"2px 8px",borderRadius:10,border:"1px solid #E2E6EA"}}>{fiches.length} fiche{fiches.length>1?"s":""}</span>
      <span style={{fontSize:13,color:"#9CA3AF"}}>{ouvert?"▲":"▼"}</span>
    </div>
    {ouvert&&<div style={{marginTop:6}}>
      {fiches.map(f=><FicheItem key={f.id} f={f} onOpen={onOpen} onApercu={onApercu} onDelete={onDelete} onStatutChange={onStatutChange} categories={categories} onDupliquer={onDupliquer}/>)}
    </div>}
  </div>);
}

// ─── DOSSIER CLIENT (niveau 1) ───────────────────────────────────────────
function DossierClient({client,cible,fiches,onOpen,onApercu,onDelete,onStatutChange,categories,onDupliquer}){
  const [ouvert,setOuvert]=useState(!!cible&&cible.client===client);
  // Grouper par DE
  const parDE={};
  fiches.forEach(f=>{const d=f.de||"Sans DE";if(!parDE[d])parDE[d]=[];parDE[d].push(f);});
  const deList=Object.keys(parDE).sort();
  const nbDE=deList.length;
  return(<div style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",marginBottom:8,overflow:"hidden"}}>
    <div onClick={()=>setOuvert(!ouvert)} style={{padding:"12px 16px",display:"flex",alignItems:"center",gap:10,cursor:"pointer",background:"#F8F9FA"}}>
      <span style={{fontSize:16}}>{ouvert?"📂":"📁"}</span>
      <div style={{flex:1,minWidth:0}}>
        <p style={{margin:0,fontSize:14,fontWeight:700,color:"#1A1A2E",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{client}</p>
        <p style={{margin:0,fontSize:11,color:"#9CA3AF"}}>{nbDE} N° DE · {fiches.length} fiche{fiches.length>1?"s":""}</p>
      </div>
      <span style={{fontSize:13,color:"#9CA3AF"}}>{ouvert?"▲":"▼"}</span>
    </div>
    {ouvert&&<div style={{padding:"8px 0 8px 0"}}>
      {deList.map(de=><DossierDE key={de} de={de} client={client} cible={cible} fiches={parDE[de]} onOpen={onOpen} onApercu={onApercu} onDelete={onDelete} onStatutChange={onStatutChange} categories={categories} onDupliquer={onDupliquer}/>)}
    </div>}
  </div>);
}

// ─── PAGE ACCUEIL ────────────────────────────────────────────────────────
// Fiche d'entrée VIERGE (demande du 03/11/2026) : une feuille A4 par matériel, pour remplir l'Entrée à la main quand la tablette n'est pas disponible
const TYPES_ENTREE_VIERGE=[{id:"Moteur",emoji:"⚙️",titre:"Moteur"},{id:"Pompe",emoji:"💧",titre:"Pompe"},{id:"Moto-réducteur",emoji:"🔧",titre:"Moto-réducteur"},{id:"Ventilateur",emoji:"🌀",titre:"Ventilateur"},{id:TYPE_CHEMINEE,emoji:"🚆",titre:"Cheminée de freinage"},{id:"Autre",emoji:"🧰",titre:"Autre matériel"}];
function imprimerEntreeVierge(type,titre){
  const etape=etapesPourType(type,{})[0];
  lancerImpression(genHtmlEntreeVierge(titre,(champsPourType(type)||{})[etape]||[]));
}
function ModalEntreeVierge({onFermer}){
  return(<div onClick={onFermer} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:16}}><div onClick={e=>e.stopPropagation()} style={{background:"#fff",borderRadius:14,padding:"24px 20px",width:"100%",maxWidth:420,boxShadow:"0 8px 40px rgba(0,0,0,0.2)"}}>
    <p style={{fontSize:17,fontWeight:700,margin:"0 0 4px"}}>🖨 Fiche d'entrée vierge</p>
    <p style={{fontSize:13,color:"#6B7280",margin:"0 0 14px"}}>Une feuille A4 à remplir à la main si la tablette n'est pas disponible. Quel matériel ?</p>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>{TYPES_ENTREE_VIERGE.map(t=><button key={t.id} type="button" onClick={()=>{imprimerEntreeVierge(t.id,t.titre);onFermer();}} style={{...S.p2,justifyContent:"flex-start",gap:8,padding:"10px 12px",fontSize:13}}><span>{t.emoji}</span><span>{t.titre}</span></button>)}</div>
    <button type="button" onClick={onFermer} style={{...S.p2,width:"100%",justifyContent:"center",marginTop:12}}>Fermer</button>
  </div></div>);
}

function PageAccueil({fiches,setFiches,onNew,onOpen,onApercu,onStatutChange,categories,onDupliquer}){
  const lecture=React.useContext(LectureCtx);
  const [loading,setLoading]=useState(true);const [q,setQ]=useState("");const [fs,setFs]=useState("Tous");const [entreeVierge,setEntreeVierge]=useState(false);
  useEffect(()=>{db.get("fiches","?order=created_at.desc").then(d=>{setFiches(Array.isArray(d)?d:[]);setLoading(false);}).catch(()=>setLoading(false));},[]);
  async function onStatutChange(ficheId,newStatut){await db.patch("fiches","?id=eq."+ficheId,{statut_chantier:newStatut});setFiches(prev=>prev.map(f=>f.id===ficheId?{...f,statut_chantier:newStatut}:f));}
  function onDelete(id){setFiches(prev=>prev.filter(f=>f.id!==id));}
  const filtrees=fiches.filter(f=>{
    const qq=q.toLowerCase();
    const matchQ=!qq||(f.de||"").toLowerCase().includes(qq)||(f.client||"").toLowerCase().includes(qq)||(f.materiel||"").toLowerCase().includes(qq);
    const matchS=fs==="Tous"||(f.statut_chantier||"A_demonter")===fs;
    return matchQ&&matchS;
  });
  const parClient={};filtrees.forEach(f=>{const c=f.client||"Sans client";if(!parClient[c])parClient[c]=[];parClient[c].push(f);});
  const clientList=Object.keys(parClient).sort();
  // sous-onglets : « Fiches » (une ligne par fiche : N° DE, client, matériel) et « Dossiers » (client > N° DE > fiche) ; le dernier choisi est mémorisé sur l'appareil
  const largeur=useWidth();
  const [sous,setSousEtat]=useState(()=>{try{return localStorage.getItem("pmv_atelier_sous")==="dossiers"?"dossiers":"fiches";}catch(e){return "fiches";}});
  const [cible,setCible]=useState(null);
  const setSous=x=>{setSousEtat(x);setCible(null);try{localStorage.setItem("pmv_atelier_sous",x);}catch(e){/* mémorisation facultative */}};
  const versDossier=fi=>{setCible({client:fi.client||"Sans client",de:fi.de||"Sans DE"});setSousEtat("dossiers");try{localStorage.setItem("pmv_atelier_sous","dossiers");}catch(e){/* facultatif */}};
  const nbDossiers=new Set(filtrees.map(fi=>(fi.client||"Sans client")+"|"+(fi.de||"Sans DE"))).size;
  // sous-onglet « Fiches » : les fiches terminées ne s'affichent pas d'office ; un bouton les montre (choix mémorisé sur l'appareil) ; choisir le statut « Terminé » dans le filtre les montre aussi
  const [voirTermines,setVoirTerminesEtat]=useState(()=>{try{return localStorage.getItem("pmv_atelier_termines")==="1";}catch(e){return false;}});
  const setVoirTermines=x=>{setVoirTerminesEtat(x);try{localStorage.setItem("pmv_atelier_termines",x?"1":"0");}catch(e){/* mémorisation facultative */}};
  const estTermine=f=>(f.statut_chantier||"A_demonter")==="Termine";
  const nbTermines=filtrees.filter(estTermine).length;
  const termineVisibles=voirTermines||fs==="Termine";
  const lignesFiches=termineVisibles?filtrees:filtrees.filter(f=>!estTermine(f));
  const grille=largeur>=700;
  // ordinateur (≥ 1100 px) : la liste montre aussi le type de matériel, le statut et la date d’entrée
  const large=largeur>=1100;
  const colonnes=large?"120px minmax(0,1.2fr) minmax(0,1.6fr) 120px 140px 100px 110px":"120px minmax(0,1fr) minmax(0,1.3fr) 110px";
  const devisCount=fiches.filter(f=>(f.statut_chantier||"A_demonter")==="Devis").length;
  return(<div style={{maxWidth:"var(--lp,900px)",margin:"0 auto",padding:"20px 16px"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20,flexWrap:"wrap",gap:10}}>
      <div style={{display:"flex",alignItems:"center",gap:12}}>
        <div>
          <h1 style={{fontSize:22,fontWeight:800,margin:0}}>Fiches atelier</h1>
          <p style={{fontSize:13,color:"#6B7280",margin:"3px 0 0"}}>{clientList.length} client{clientList.length>1?"s":""} · {fiches.length} fiche{fiches.length>1?"s":""}</p>
        </div>
        {devisCount>0&&<span style={{background:"#FFF8E1",color:"#E8720C",fontSize:12,padding:"4px 12px",borderRadius:20,fontWeight:600}}>⚠ {devisCount} devis en attente</span>}
      </div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <button style={S.p2} onClick={()=>setEntreeVierge(true)} title="Imprimer une fiche d'entrée vierge (A4) à remplir à la main">🖨 Entrée vierge</button>
        {!lecture&&<button style={S.p1} onClick={onNew}>+ Nouvelle fiche</button>}
      </div>
      {entreeVierge&&<ModalEntreeVierge onFermer={()=>setEntreeVierge(false)}/>}
    </div>
    <div style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",padding:"12px 16px",marginBottom:16,display:"flex",gap:10,flexWrap:"wrap"}}>
      <input value={q} onChange={e=>setQ(e.target.value)} placeholder="🔍 Client, N° DE, lieu..." style={{...S.inp,flex:1,minWidth:160}}/>
      <select value={fs} onChange={e=>setFs(e.target.value)} style={{...S.sel,width:160}}>
        <option value="Tous">Tous statuts</option>
        {STATUTS_CHANTIER.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
    </div>
    <div role="tablist" aria-label="Affichage des fiches atelier" style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:14}}>
      {[["fiches","📋 Fiches ("+lignesFiches.length+")"],["dossiers","📁 Dossiers ("+nbDossiers+")"]].map(([id,lib])=><button key={id} type="button" role="tab" aria-selected={sous===id} onClick={()=>setSous(id)} style={{padding:"8px 18px",minHeight:44,borderRadius:22,border:"1.5px solid "+(sous===id?"#1B4F8A":"#D1D5DB"),background:sous===id?"#1B4F8A":"#fff",color:sous===id?"#fff":"#374151",fontSize:14,fontWeight:700,cursor:"pointer"}}>{lib}</button>)}
      {sous==="fiches"&&fs!=="Termine"&&(nbTermines>0||voirTermines)&&<button type="button" onClick={()=>setVoirTermines(!voirTermines)} aria-pressed={voirTermines} style={{marginLeft:"auto",padding:"8px 16px",minHeight:44,borderRadius:22,border:"1.5px solid #6B7280",background:voirTermines?"#6B7280":"#fff",color:voirTermines?"#fff":"#4B5563",fontSize:13,fontWeight:700,cursor:"pointer"}}>{voirTermines?"🙈 Masquer les terminées":"👁 Afficher les terminées ("+nbTermines+")"}</button>}
    </div>
    {loading&&<div style={{textAlign:"center",padding:40,color:"#9CA3AF"}}>Chargement…</div>}
    {!loading&&clientList.length===0&&<div style={{textAlign:"center",padding:40,color:"#9CA3AF",background:"#fff",borderRadius:10,border:"1px solid #E2E6EA"}}>{fiches.length===0?"Aucune fiche — créez la première !":"Aucun résultat."}</div>}
    {sous==="fiches"&&!loading&&filtrees.length>0&&lignesFiches.length===0&&<div style={{textAlign:"center",padding:30,color:"#6B7280",background:"#fff",borderRadius:10,border:"1px solid #E2E6EA"}}>Toutes les fiches de cette sélection sont terminées : touchez « Afficher les terminées » pour les voir.</div>}
    {sous==="fiches"&&!loading&&lignesFiches.length>0&&<div style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",overflow:"hidden"}}>
      {grille&&<div style={{display:"grid",gridTemplateColumns:colonnes,gap:12,padding:"9px 16px",background:"#F3F6FA",fontSize:11,fontWeight:700,color:"#1B4F8A",textTransform:"uppercase",letterSpacing:".04em"}}><span>N° DE</span><span>Client</span><span>Matériel</span>{large&&<><span>Type</span><span>Statut</span><span>Entrée</span></>}<span/></div>}
      {lignesFiches.map(fi=><div key={fi.id} role="button" tabIndex={0} onClick={()=>onOpen(fi)} onKeyDown={e=>{if(e.key==="Enter")onOpen(fi);}} style={grille
        ?{display:"grid",gridTemplateColumns:colonnes,gap:12,alignItems:"center",padding:"10px 16px",borderTop:"1px solid #EEF1F5",cursor:"pointer"}
        :{display:"flex",alignItems:"center",gap:10,padding:"10px 14px",borderTop:"1px solid #EEF1F5",cursor:"pointer"}}>
        {grille
          ?<><span style={{fontSize:13,fontWeight:700,color:"#1B4F8A"}}>{fi.de||"Sans DE"}</span><span style={{fontSize:13,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}} title={fi.client||""}>{fi.client||"—"}</span><span style={{fontSize:13,color:"#4B5563",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}} title={fi.materiel||""}><BadgeVerrou id={fi.id}/>{fi.materiel||"—"}</span>{large&&(()=>{const stF=statutInfo(fi.statut_chantier);return <><span style={{fontSize:13,color:"#4B5563"}}>{fi.type_materiel||"Moteur"}</span><span><span style={{fontSize:11,fontWeight:600,padding:"2px 8px",borderRadius:12,whiteSpace:"nowrap",background:stF.bg,color:stF.color}}>{stF.label}</span></span><span style={{fontSize:12,color:"#6B7280"}}>{fi.created_at?new Date(fi.created_at).toLocaleDateString("fr-FR"):"—"}</span></>;})()}</>
          :<div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700,color:"#1B4F8A",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}><BadgeVerrou id={fi.id}/>{fi.de||"Sans DE"} <span style={{color:"#1A1A2E",fontWeight:600}}>· {fi.client||"—"}</span></div><div style={{fontSize:12,color:"#6B7280",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{fi.materiel||"—"}</div></div>}
        <button type="button" onClick={e=>{e.stopPropagation();versDossier(fi);}} title="Voir ce dossier (client > N° DE)" style={{...S.p2,fontSize:12,padding:"5px 10px",minHeight:36,whiteSpace:"nowrap"}}>📁 Dossier</button>
      </div>)}
    </div>}
    {sous==="dossiers"&&<div className="grille-large">{clientList.map(c=><DossierClient key={c} client={c} cible={cible} fiches={parClient[c]} onOpen={onOpen} onApercu={onApercu} onDelete={onDelete} onStatutChange={onStatutChange} categories={categories} onDupliquer={onDupliquer}/>)}</div>}
  </div>);
}

function PageChoix({onChoisir,onRetour}){
  const mats=[{id:"Moteur",emoji:"⚙️",desc:"Moteur électrique seul"},{id:"Pompe",emoji:"💧",desc:"Corps de pompe + moteur"},{id:"Moto-réducteur",emoji:"🔧",desc:"Moto-réducteur complet"},{id:"Ventilateur",emoji:"🌀",desc:"Ventilateur seul ou avec son moteur (centrifuge, hélicoïde, VMC…)"},{id:TYPE_CHEMINEE,emoji:"🚆",desc:"PMV Rail : cheminée de freinage de train (SNCF / IMATEQ)"},{id:"Autre",titre:"Autre matériel",emoji:"🧰",desc:"Treuil, compresseur… même fiche que le moteur, le type est saisi à la main"}];
  return(<div style={{maxWidth:"var(--lp,700px)",margin:"0 auto",padding:"20px 16px"}}><button style={{...S.p2,marginBottom:20}} onClick={onRetour}>← Retour</button><h2 style={{fontSize:20,fontWeight:800,margin:"0 0 6px"}}>Nouvelle fiche — quel matériel ?</h2><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(180px,1fr))",gap:14}}>{mats.map(m=><div key={m.id} onClick={()=>onChoisir(m.id)} style={{...S.card,textAlign:"center",cursor:m.soon?"default":"pointer",opacity:m.soon?0.6:1}}><div style={{fontSize:32,marginBottom:8}}>{m.emoji}</div><p style={{fontWeight:700,fontSize:15,margin:"0 0 4px"}}>{m.titre||m.id}</p><p style={{fontSize:12,color:"#9CA3AF",margin:0}}>{m.desc}</p>{m.soon&&<p style={{fontSize:11,color:"#E8720C",margin:"6px 0 0"}}>Bientôt disponible</p>}</div>)}</div></div>);
}

// ─── RAPPORT CLIENT (moteur) ────────────────────────────────────────────
const VERDICT_OPTIONS=["Conforme","Non conforme","Autre"];
const RAPPORT_TEXT_KEYS=["nature_rapport","remarque_releve","pression_attendue","commentaire_pression","conclusion_pompe","preconisation","bouchon_stockage","verifie_par","mois_annee","adresse_chantier","contact","bordereau","commande_achat","date_depart","materiel_controle","descriptif_travaux","commentaire_vibration_avant","commentaire_roulements","commentaire_demontage","ensemble_libre","commentaire_apres","certifie_par","realise_par","date","adx_captures","adx_fiche","sections","termine","termine_le","dip_pompe_texte","dip_conclusion","travaux_rapport","conclusion_ventilateur","demande_client",...CLES_NOTES];
// ventilateur : textes préremplis depuis la fiche ; vidés à la main, ils sont enregistrés vides (sinon l'ancien texte reviendrait à la prochaine ouverture)
const RAPPORT_SECTIONS_VENTILATEUR=[
  {key:"iso",label:"Tableau de la norme ISO des vibrations"},
  {key:"releve",label:"Relevé d'information (ventilateur et moteur)"},
  {key:"electrique",label:"Informations électriques du moteur (isolements, captures d'appareil)"},
  {key:"avant",label:"Essai en rotation à l'arrivée"},
  {key:"mecanique",label:"Démontage et partie mécanique"},
  {key:"apres",label:"Relevé après entretien"},
  {key:"conclusion",label:"Conclusion et signatures"},
];
// pompe (hors DIP) : mêmes sections, intitulés adaptés (rapportModele.js : construireRapportPompe)
const RAPPORT_SECTIONS_POMPE=[
  {key:"electrique",label:"Informations électriques (isolements, captures d'appareil)"},
  {key:"avant",label:"Essai en rotation à l'arrivée (vibrations avant démontage)"},
  {key:"mecanique",label:"Partie mécanique du moteur, partie hydraulique et pression"},
  {key:"apres",label:"Niveau global de vibration après entretien (moteur seul, moteur + pompe)"},
  {key:"conclusion",label:"Conclusion et signatures"},
];
// pompe « sans moteur » : pas de section électrique, et des intitulés sans moteur
const sectionsPompeSeule=sections=>sections.filter(s=>s.key!=="electrique").map(s=>s.key==="mecanique"?{...s,label:"Partie hydraulique et pression"}:s.key==="apres"?{...s,label:"Niveau global de vibration après entretien (pompe)"}:s);
const RAPPORT_SECTIONS=[
  {key:"electrique",label:"Photo à l'arrivée + rapport électrique du bobinage"},
  {key:"avant",label:"Relevé électrique + vibration avant entretien"},
  {key:"mecanique",label:"Partie mécanique après extraction des roulements"},
  {key:"apres",label:"Essai mécanique + relevé après entretien"},
  {key:"conclusion",label:"Conclusion et signatures"},
];
const RAPPORT_VERDICT_KEYS=["verdict_ventilation","verdict_arbre_v","verdict_hydraulique","verdict_cq","verdict_arbre_av","verdict_flasque_av","verdict_arbre_ar","verdict_flasque_ar","verdict_bobinage","verdict_masse","verdict_meca","verdict_elec"];
const RAPPORT_PHOTO_SLOTS=[
  {key:"plaque_moteur",categorie:"Plaque moteur",label:"Plaque moteur (à l'arrivée)"},
  {key:"vue_ensemble",categorie:"Vue d'ensemble",label:"Moteur (vue d'ensemble à l'arrivée)"},
  {key:"skf_av_dem",categorie:"Screen SKF avant au démontage",label:"Vibration avant démontage — côté commande"},
  {key:"skf_ar_dem",categorie:"Screen SKF arrière au démontage",label:"Vibration avant démontage — côté opposé"},
  {key:"stator_av",categorie:"Stator avant",label:"Chignon (démontage)"},
  {key:"stator_ar",categorie:"Stator arrière",label:"Arrière (démontage)"},
  {key:"skf_av_rem",categorie:"Screen SKF avant au remontage",label:"Vibration après remontage — côté commande"},
  {key:"skf_ar_rem",categorie:"Screen SKF arrière au remontage",label:"Vibration après remontage — côté opposé"},
  {key:"apres",categorie:null,label:"Photo après entretien"},
  // rapport de la pompe DIP : la photo choisie à la main passe avant celle de la fiche ; « Plaque moteur » : la 1re photo = ancien moteur, une 2e (la dernière) = nouveau moteur
  {key:"dip_vue",categorie:"Vue d'ensemble",label:"Page de garde : pompe et moteur",dip:true,manuelDabord:true},
  {key:"dip_ancien",categorie:"Plaque moteur",label:"Plaque de l'ancien moteur",dip:true,manuelDabord:true},
  {key:"dip_pompe",categorie:"Flasque avant",label:"Pompe : roue et flasque",dip:true,manuelDabord:true},
  {key:"dip_nouveau",categorie:"Plaque moteur",rang:"dernier",label:"Plaque du nouveau moteur",dip:true,manuelDabord:true},
  // rapport d'une pompe autre que DIP (entretien ou expertise) ; les photos de la fiche sont reprises d'après leur catégorie, sinon on les ajoute ici
  {key:"pompe_vue",categorie:"Vue d'ensemble",label:"Page de garde : la pompe (vue d'ensemble)",pompe:true,manuelDabord:true},
  {key:"plaque_pompe",categorie:"Plaque pompe",label:"Plaque de la pompe",pompe:true},
  {key:"skf_av_p",categorie:"Screen SKF avant pompe au démontage",label:"Vibration de la pompe à l'arrivée — avant",pompe:true},
  {key:"skf_ar_p",categorie:"Screen SKF arrière pompe au démontage",label:"Vibration de la pompe à l'arrivée — arrière",pompe:true},
  {key:"skf_av_ms",categorie:"Screen SKF avant au remontage (moteur seul)",label:"Vibration moteur seul — côté commande",pompe:true},
  {key:"skf_ar_ms",categorie:"Screen SKF arrière au remontage (moteur seul)",label:"Vibration moteur seul — côté opposé",pompe:true},
  {key:"pompe_banc",categorie:null,label:"Photo du banc d'essai",pompe:true},
  {key:"pompe_courbe",categorie:null,label:"Courbe constructeur de la pompe",pompe:true},
  {key:"pompe_dem1",categorie:"Divers",rang:0,label:"Après démontage n°1",pompe:true,manuelDabord:true},
  {key:"pompe_dem2",categorie:"Divers",rang:1,label:"Après démontage n°2",pompe:true,manuelDabord:true},
  {key:"pompe_dem3",categorie:"Divers",rang:2,label:"Après démontage n°3",pompe:true,manuelDabord:true},
  {key:"pompe_dem4",categorie:"Divers",rang:3,label:"Après démontage n°4",pompe:true,manuelDabord:true},
  // rapport d'un ventilateur (construireRapportVentilateur) ; la plaque moteur, le chignon et les captures SKF du moteur reprennent les cases ci-dessus
  {key:"vent_vue",categorie:"Vue d'ensemble",label:"Page de garde : le ventilateur (vue d'ensemble)",vent:true,manuelDabord:true},
  {key:"vent_plaque",categorie:"Plaque ventilation",autres:["Plaque ventilateur"],label:"Plaque du ventilateur",vent:true},
  {key:"vent_skf_av",categorie:null,label:"Vibration du ventilateur à l'arrivée — côté entraînement",vent:true},
  {key:"vent_skf_ar",categorie:null,label:"Vibration du ventilateur à l'arrivée — côté opposé",vent:true},
  {key:"vent_roul_av",categorie:"Roulement avant",label:"Roulement moteur côté commande",vent:true},
  {key:"vent_roul_ar",categorie:"Roulement arrière",label:"Roulement moteur côté opposé",vent:true},
  {key:"vent_dem1",categorie:"Divers",rang:0,label:"Après démontage n°1",vent:true,manuelDabord:true},
  {key:"vent_dem2",categorie:"Divers",rang:1,label:"Après démontage n°2",vent:true,manuelDabord:true},
  {key:"vent_dem3",categorie:"Divers",rang:2,label:"Après démontage n°3",vent:true,manuelDabord:true},
  {key:"vent_dem4",categorie:"Divers",rang:3,label:"Après démontage n°4",vent:true,manuelDabord:true},
  {key:"vent_fini",categorie:"Matériel fini",label:"Matériel fini",vent:true,manuelDabord:true},
];
// photos du formulaire d'un ventilateur, dans l'ordre du rapport ; celles du moteur disparaissent pour un « Ventilateur seul »
const PHOTOS_VENTILATEUR=["vent_vue","vent_plaque","plaque_moteur","vent_skf_av","vent_skf_ar","skf_av_dem","skf_ar_dem","vent_dem1","vent_dem2","vent_dem3","vent_dem4","stator_av","stator_ar","vent_roul_av","vent_roul_ar","skf_av_rem","skf_ar_rem","vent_fini"];
const PHOTOS_MOTEUR_VENTILATEUR=["plaque_moteur","skf_av_dem","skf_ar_dem","stator_av","stator_ar","vent_roul_av","vent_roul_ar","skf_av_rem","skf_ar_rem"];
// photo d'une case du rapport : celle de la fiche (catégorie) ou celle ajoutée à la main ; cases DIP : la photo ajoutée à la main d'abord
function photoDuSlot(s,photosFiche,data){
  const manuel=data["photo_"+s.key+"_url"]||null;
  let auto=null;
  if(s.categorie){const l=(photosFiche||[]).filter(p=>p.categorie_nom===s.categorie||(s.autres||[]).includes(p.categorie_nom));auto=s.rang==="dernier"?(l.length>1?l[l.length-1]:null):(typeof s.rang==="number"?(l[s.rang]||null):(l[0]||null));}
  return s.manuelDabord?(manuel||(auto?auto.url:null)):(auto?auto.url:manuel);
}


function ChampVerdict({valeur,onChange}){
  const isAutre=(valeur||"").indexOf("Autre:")===0;
  return(<div style={{display:"flex",flexDirection:"column",gap:5}}>
    <select value={isAutre?"Autre":(valeur||"")} onChange={e=>{if(e.target.value==="Autre")onChange("Autre:");else onChange(e.target.value);}} style={S.sel}>
      <option value="">— Sélectionner</option>
      {VERDICT_OPTIONS.map(o=><option key={o} value={o}>{o}</option>)}
    </select>
    {isAutre&&<input type="text" placeholder="Préciser..." value={valeur.replace("Autre:","")} onChange={e=>onChange("Autre:"+e.target.value)} style={S.inp}/>}
  </div>);
}

function LigneVerdict({label,rk,data,upd}){
  // le libellé et la liste passent l'un sous l'autre sur écran étroit (téléphone 320 px : la colonne fixe de 200 px débordait)
  return(<div style={{display:"flex",flexWrap:"wrap",gap:10,alignItems:"flex-start",marginBottom:10}}>
    <label style={{...S.lbl,marginTop:8,flex:"1 1 180px",minWidth:0}}>{label}</label>
    <div style={{flex:"1 1 200px",maxWidth:200,minWidth:0}}><ChampVerdict valeur={data[rk]||""} onChange={v=>upd(rk,v)}/></div>
  </div>);
}

function BlocPhotoRapport({slot,url,ficheId,uploading,onUpload}){
  const [vue,setVue]=useState(false);const L=React.useContext(LegendesCtx);
  const legende=url&&L?L.de(url):"";
  return(<div style={{display:"flex",flexDirection:"column",gap:6,alignItems:"center"}}>
    {url
      ?<img src={url} alt={slot.label} style={{width:110,height:80,objectFit:"cover",borderRadius:6,border:"1px solid #E2E6EA",cursor:"pointer"}} onClick={()=>setVue(true)}/>
      :<div style={{width:110,height:80,borderRadius:6,border:"1.5px dashed #D1D5DB",display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,color:"#9CA3AF",textAlign:"center",padding:4}}>Non disponible</div>
    }
    {ficheId?<SourcesPhoto multiple={false} petit occupe={uploading===slot.key} onFichiers={fs=>onUpload(slot.key,fs[0])} styleBouton={S.p2}/>:<span style={{fontSize:10,color:"#9CA3AF"}}>Enregistrez d'abord la fiche</span>}
    <span style={{fontSize:10,color:"#6B7280",textAlign:"center"}}>{slot.label}</span>
    {legende&&<span style={{fontSize:10,color:"#1B4F8A",textAlign:"center",maxWidth:140,overflowWrap:"anywhere"}}>💬 {legende}</span>}
    {vue&&url&&<Visionneuse photos={[{url,categorie_nom:slot.label}]} index={0} onIndex={()=>{}} onFermer={()=>setVue(false)}/>}
  </div>);
}

// ─── Rapports client personnalisables (Maintenance → Rapports : configRapports.js, rapportPerso.js) ────
// champs de la fiche atelier d'un type de matériel, à plat : {id:{type,label,unite}} (sert à écrire une valeur de la fiche dans un rapport)
function champsRapport(type){
  const m={};const map=champsPourType(type);
  Object.keys(map).forEach(e=>map[e].forEach(c=>{if(c.id&&!m[c.id])m[c.id]={type:c.type,label:c.label,unite:c.unite};}));
  return m;
}
// idem en liste pour l'éditeur (sans intertitres, messages, schémas ni conformités calculées)
function champsRapportListe(type){
  const out=[];const vus={};const map=champsPourType(type);
  Object.keys(map).forEach(e=>map[e].forEach(c=>{
    if(!c.id||vus[c.id]||["titre","conseil","illustration","verdict","calcul"].includes(c.type))return;
    vus[c.id]=1;
    out.push({id:c.id,label:c.label||c.id,type:c.type,etape:e,categorie:c.type==="photo_requise"?(c.categorie||c.label):undefined});
  }));
  return out;
}
// ce que les rapports reçoivent en plus des photos (jamais enregistré) : type de matériel, photos de la fiche, champs, et le brouillon de la Maintenance pour un aperçu
// étapes et champs d'UNE fiche, dans l'ordre : les rapports y lisent les observations et remarques (rapportNotes.js)
function etapesRapport(type,v){const champs=champsPourFiche(type,v);return insererEtapeSuiviDevis(etapesPourType(type,v),v,cleAtelier(type)).map(nom=>({nom,champs:champs[nom]||[]}));}
function metaRapport(type,photosFiche,config){return {type,fiche:photosFiche||[],champs:champsRapport(type),config:config||null,etapesDe:v=>etapesRapport(type,v)};}
// Page du rapport : la demande du client et les remarques de la fiche, rubrique par rubrique, à corriger ou vider avant l'envoi
function CarteRemarques({v,data,upd,meta,nature,avecDemande}){
  const auto=notesFiche(v,meta,nature);
  const rubriques=RUBRIQUES_NOTES.filter(([cle])=>auto[cle].length||has_(data["obs_"+cle]));
  const demande=data.demande_client!==undefined?data.demande_client:(v.demande_client||"");
  const zone={...S.inp,resize:"vertical",fontFamily:"inherit"};
  return(<div style={{...S.card,border:"1.5px solid #1B4F8A"}}>
    <p style={{fontSize:13,fontWeight:700,margin:"0 0 4px"}}>Demande du client et remarques de la fiche</p>
    <p style={{fontSize:11,color:"#6B7280",margin:"0 0 12px"}}>Tout ce qui est écrit sur la fiche est repris dans le rapport. <b>Relisez avant d'envoyer</b> : corrigez, ou videz une case pour ne rien imprimer (la fiche n'est pas modifiée).</p>
    {(avecDemande||has_(demande))&&<div style={{marginBottom:10}}><label style={S.lbl}>Demande du client</label><textarea value={demande} onChange={e=>upd("demande_client",e.target.value)} aria-label="Demande du client" style={{...zone,minHeight:50}}/></div>}
    {rubriques.map(([cle,titre])=>{const texte=data["obs_"+cle]!==undefined?data["obs_"+cle]:auto[cle].join("\n");
      return <div key={cle} style={{marginBottom:10}}><label style={S.lbl}>{titre}</label><textarea value={texte} onChange={e=>upd("obs_"+cle,e.target.value)} aria-label={"Remarques — "+titre} rows={Math.min(8,Math.max(2,String(texte).split("\n").length+1))} style={zone}/></div>;})}
    {!rubriques.length&&<p style={{fontSize:12,color:"#9CA3AF",margin:0}}>Aucune observation saisie sur la fiche.</p>}
  </div>);
}
// charge une fiche comme le font les pages de rapport (valeurs, photos, réponses déjà enregistrées) : sert à l'aperçu de la Maintenance
// rapport d'une fiche validée avant l'ajout de la date de fin : reprise dans l'historique (affichage seulement, rien n'est écrit)
async function completerDateFin(ficheId,vv){
  if(vv.date_fin_travaux)return vv;
  try{const rows=await db.get("fiche_historique","?fiche_id=eq."+ficheId+"&select=action,etape,moment&order=moment.asc");const d=dateFinHistorique(rows,vv);if(d)vv.date_fin_travaux=d;}catch(e){/* rapport sans date de fin */}
  return vv;
}
async function preparerRapport(ficheId,type,config){
  const [valeurs,fotos,params]=await Promise.all([db.get("fiche_valeurs","?fiche_id=eq."+ficheId),db.get("fiche_photos","?fiche_id=eq."+ficheId+"&order=created_at"),chargerParamsApp()]);
  const vv={};if(Array.isArray(valeurs))valeurs.forEach(r=>{vv[r.champ_id]=r.valeur;});
  await completerDateFin(ficheId,vv);
  const photosFiche=Array.isArray(fotos)?fotos.map(p=>({...p,url:db.photoUrl(p.storage_path)})):[];
  let data,resolues;
  if(type===TYPE_CHEMINEE){
    data=valeursDepartRapportCheminee(vv);
    Object.keys(vv).forEach(k=>{if(k.indexOf(PREFIXE_RAPPORT_CHEMINEE)===0)data[k.slice(PREFIXE_RAPPORT_CHEMINEE.length)]=vv[k];});
    if(data.materiel_controle===undefined)data.materiel_controle=(params&&params.rapportch_materiel_controle)||MATERIEL_CHEMINEE_DEFAUT;
    resolues=resoudrePhotosCheminee(photosFiche,data);
  }else{
    data={};
    RAPPORT_TEXT_KEYS.forEach(k=>{if(vv["rapport_"+k]!==undefined)data[k]=vv["rapport_"+k];});
    RAPPORT_VERDICT_KEYS.forEach(k=>{if(vv["rapport_"+k]!==undefined)data[k]=vv["rapport_"+k];});
    RAPPORT_PHOTO_SLOTS.forEach(s=>{const k="photo_"+s.key+"_url";if(vv["rapport_"+k]!==undefined)data[k]=vv["rapport_"+k];});
    if(data.commentaire_apres===undefined)data.commentaire_apres=departAtelierDefaut(vv);
    if(data.materiel_controle===undefined)data.materiel_controle=materielControleDefaut((params&&params.rapport_materiel_controle)||MATERIEL_CONTROLE_DEFAUT,vv);
    resolues={};
    RAPPORT_PHOTO_SLOTS.forEach(s=>{resolues[s.key]=photoDuSlot(s,photosFiche,data);});
  }
  resolues._meta=metaRapport(type,photosFiche,config);
  return {v:vv,data,photos:resolues};
}
async function apercuRapportMaintenance(type,ficheId,config){
  const r=await preparerRapport(ficheId,type,config);
  if(type===TYPE_CHEMINEE)await apercuRapportCheminee(r.v,r.data,r.photos);else await apercuRapport(r.v,r.data,r.photos);
}

// Rapport « enregistré et terminé » : une fois marqué, il passe dans « Déjà fait » de l'onglet Rapport ; si la fiche était dans la colonne « Rapport à faire » du Planning, elle passe dans « Terminé »
function BlocRapportTermine({termine,termineLe,statutChantier,occupe,peut,onTerminer,note}){
  const quand=/^\d{4}-\d{2}-\d{2}$/.test(termineLe||"")?new Date(termineLe+"T00:00:00").toLocaleDateString("fr-FR"):"";
  return(<div style={{...S.card,border:"1.5px solid "+(termine?"#22863A":"#B45309"),background:termine?"#F0FFF4":"#fff"}}>
    {termine
      ?<>
        <p style={{fontSize:14,fontWeight:700,margin:"0 0 6px",color:"#1B6B2E"}}>✅ Rapport enregistré et terminé{quand?" le "+quand:""}</p>
        <p style={{fontSize:11,color:"#6B7280",margin:"0 0 10px"}}>Il est dans « Déjà fait » de l'onglet Rapport. Si vous devez encore le modifier, rouvrez-le : il retourne dans « À faire ».</p>
        <button type="button" style={{...S.p2,fontSize:12,padding:"7px 12px"}} disabled={occupe||!peut} onClick={()=>onTerminer(false)}>↩ Rouvrir le rapport</button>
      </>
      :<>
        <p style={{fontSize:13,fontWeight:700,margin:"0 0 4px"}}>Rapport fini ?</p>
        <p style={{fontSize:11,color:"#6B7280",margin:"0 0 10px"}}>Enregistre le rapport et le marque comme terminé : il passe dans « Déjà fait » de l'onglet Rapport.{statutChantier==="Rapport_a_faire"?" La fiche quittera la colonne « Rapport à faire » du Planning pour « Terminé ».":""}</p>
        <button type="button" style={{...S.p1,background:"#22863A"}} disabled={occupe||!peut} onClick={()=>onTerminer(true)}>{occupe?"💾 ...":"✅ Enregistrer le rapport et le marquer terminé"}</button>
      </>}
    {note&&<p style={{fontSize:12,color:"#1B4F8A",margin:"10px 0 0"}}>{note}</p>}
  </div>);
}

const has_=x=>x!==undefined&&x!==null&&String(x).trim()!=="";
function PageRapport({ficheId,techs,onRetour,typeMateriel,statutChantier,onStatutChange}){
  const [loading,setLoading]=useState(true);
  const [v,setV]=useState({});
  const [photos,setPhotos]=useState([]);
  const [data,setData]=useState({});
  const [saving,setSaving]=useState(false);
  const [saved,setSaved]=useState(false);
  const [uploading,setUploading]=useState(null);
  const [exportingWord,setExportingWord]=useState(false);
  const [modeleOk,setModeleOk]=useState(false);
  const [noteStatut,setNoteStatut]=useState("");
  // réponses déjà enregistrées ou retouchées : vidées, elles sont écrites vides (sinon l'ancien texte revenait à la réouverture)
  const clesSuiviesRef=useRef(new Set());
  const legendes=useLegendes("fiche_valeurs",ficheId);

  useEffect(()=>{
    if(!ficheId){setLoading(false);return;}
    setLoading(true);
    Promise.all([
      db.get("fiche_valeurs","?fiche_id=eq."+ficheId),
      db.get("fiche_photos","?fiche_id=eq."+ficheId+"&order=created_at"),
      chargerParamsApp(),
    ]).then(async([valeurs,fotos,params])=>{
      const vv={};
      if(Array.isArray(valeurs))valeurs.forEach(r=>{vv[r.champ_id]=r.valeur;});
      await completerDateFin(ficheId,vv);
      setV(vv);
      if(Array.isArray(fotos))setPhotos(fotos.map(p=>({...p,url:db.photoUrl(p.storage_path)})));
      const d={};
      RAPPORT_TEXT_KEYS.forEach(k=>{if(vv["rapport_"+k]!==undefined)d[k]=vv["rapport_"+k];});
      RAPPORT_VERDICT_KEYS.forEach(k=>{if(vv["rapport_"+k]!==undefined)d[k]=vv["rapport_"+k];});
      RAPPORT_PHOTO_SLOTS.forEach(s=>{const k="photo_"+s.key+"_url";if(vv["rapport_"+k]!==undefined)d[k]=vv["rapport_"+k];});
      clesSuiviesRef.current=new Set(Object.keys(d));
      // textes habituels proposés (visibles et modifiables dans le formulaire avant l'export)
      if(d.commentaire_apres===undefined)d.commentaire_apres=departAtelierDefaut(vv);
      if(d.materiel_controle===undefined)d.materiel_controle=materielControleDefaut((params&&params.rapport_materiel_controle)||MATERIEL_CONTROLE_DEFAUT,vv);
      setData(d);
      setLoading(false);
    });
  },[ficheId]);

  const cheminBase=cheminFiche(v).chemin;

  function upd(k,val){clesSuiviesRef.current.add(k);setData(p=>({...p,[k]:val}));}

  function captures(){try{const a=JSON.parse(data.adx_captures||"[]");return Array.isArray(a)?a:[];}catch(e){return [];}}
  function setCaptures(arr){upd("adx_captures",JSON.stringify(arr));}
  const adxFiche=capturesFiche(data,photos); // captures ADX prises sur la fiche : reprises d'office
  function majAdxFiche(cle,patch){const r=reglagesAdxFiche(data);upd("adx_fiche",JSON.stringify({...r,[cle]:{...r[cle],...patch}}));}

  function sectionsState(){try{const s=JSON.parse(data.sections||"{}");return s;}catch(e){return {};}}
  function sectionActive(key){const s=sectionsState();return s[key]!==false;}
  function toggleSection(key){const s=sectionsState();s[key]=!sectionActive(key);upd("sections",JSON.stringify(s));}

  const photosResolved={};
  RAPPORT_PHOTO_SLOTS.forEach(s=>{photosResolved[s.key]=photoDuSlot(s,photos,data);});
  photosResolved._meta={...metaRapport(typeMateriel||"Moteur",photos),legendes:legendes.textes};
  const generique=typeGenerique(typeMateriel);
  const dip=typeMateriel==="Pompe"&&estPompeDip(v); // pompe DIP : rapport de travaux (relevés photo + conclusion), voir rapportModele.js
  const pompeAutre=typeMateriel==="Pompe"&&!dip; // autre pompe : rapport de travaux (entretien) ou d'expertise (diagnostic), un seul modèle (construireRapportPompe)
  const nature=naturePompe(data);
  const vent=typeMateriel==="Ventilateur";
  const ventSeul=vent&&estVentilateurSeul(v);
  // textes proposés d'après la fiche du ventilateur (seulement s'il y a quelque chose à proposer ; ce qui est déjà écrit n'est jamais remplacé)
  useEffect(()=>{
    if(!vent||loading)return;
    setData(d=>{
      const nat=naturePompe(d);
      const proposes={descriptif_travaux:descriptifVentilateurDefaut(nat,v),travaux_rapport:travauxVentilateurDefaut(nat,v),
        remarque_releve:String(v.description_libre||"").trim(),commentaire_vibration_avant:v.essai_vide_avant_v==="Non"?String(v.essai_vide_avant_v_pourquoi||"").trim():""};
      const manquants=Object.keys(proposes).filter(k=>d[k]===undefined&&proposes[k]);
      if(!manquants.length)return d;
      const n={...d};manquants.forEach(k=>{n[k]=proposes[k];});return n;
    });
  },[vent,loading]);
  // ventilateur : en changeant de nature, un texte proposé et non retouché suit la nouvelle nature
  function changerNatureVentilateur(val){
    setData(d=>{
      const n={...d,nature_rapport:val},avant=naturePompe(d),apres=val==="expertise"?"expertise":"entretien";
      [["descriptif_travaux",descriptifVentilateurDefaut],["travaux_rapport",travauxVentilateurDefaut]].forEach(([k,defaut])=>{
        if(d[k]===undefined||String(d[k]).trim()===defaut(avant,v))n[k]=defaut(apres,v);
      });
      return n;
    });
  }
  // texte de départ du descriptif (une seule fois : ce qui est déjà écrit n'est jamais remplacé) et choix de la nature
  useEffect(()=>{
    if(!pompeAutre||loading)return;
    setData(d=>d.descriptif_travaux===undefined?{...d,descriptif_travaux:descriptifPompeDefaut(naturePompe(d),v)}:d);
  },[pompeAutre,loading]);
  function changerNature(val){
    setData(d=>{const ancien=descriptifPompeDefaut(naturePompe(d),v);const n={...d,nature_rapport:val};
      if(!has_(d.descriptif_travaux)||String(d.descriptif_travaux).trim()===ancien)n.descriptif_travaux=descriptifPompeDefaut(val==="expertise"?"expertise":"entretien",v);
      return n;});
  }
  // textes proposés au départ pour une pompe DIP (une seule fois : ce qui est déjà écrit n'est jamais remplacé)
  useEffect(()=>{
    if(!dip||loading)return;
    setData(d=>{
      const n={...d};let ch=false;
      if(n.descriptif_travaux===undefined){n.descriptif_travaux=estSansMoteur(v)?descriptifPompeDefaut("entretien",v):DIP_DESCRIPTIF_DEFAUT;ch=true;}
      if(n.dip_pompe_texte===undefined){n.dip_pompe_texte=DIP_POMPE_TEXTE_DEFAUT;ch=true;}
      if(n.dip_conclusion===undefined){n.dip_conclusion=dipConclusionDefaut(v);ch=true;}
      return ch?n:d;
    });
  },[dip,loading]);
  async function changerFamillePompe(val){
    setV(p=>({...p,famille_pompe:val}));
    if(ficheId){try{await db.upsertChamp(ficheId,"famille_pompe",val);}catch(e){alert("Le type de pompe n'a pas pu être enregistré : "+e.message);}}
  }

  async function uploadManuel(slotKey,file){
    if(!file||!ficheId)return;
    setUploading(slotKey);
    try{
      const ext=file.name.split(".").pop()||"jpg";
      const path=(cheminBase||"photos")+"/rapport_"+slotKey+"."+ext;
      await db.uploadPhoto(path,file);
      upd("photo_"+slotKey+"_url",db.photoUrl(path));
      legendes.demander({url:db.photoUrl(path),storage_path:path});
    }catch(e){alert("Erreur upload : "+e.message);}
    setUploading(null);
  }

  async function ajouterCapture(file){
    if(!file||!ficheId)return;
    setUploading("capture");
    try{
      const arr=captures();
      const ext=file.name.split(".").pop()||"jpg";
      // Nom unique : avec un numéro d'ordre, retirer une capture puis en ajouter une autre écrasait l'image d'une capture gardée
      const path=(cheminBase||"photos")+"/rapport_adx_"+Date.now()+"."+ext;
      await db.uploadPhoto(path,file);
      setCaptures([...arr,{url:db.photoUrl(path),caption:""}]);
    }catch(e){alert("Erreur upload : "+e.message);}
    setUploading(null);
  }
  function majCaption(i,texte){const arr=captures();arr[i]={...arr[i],caption:texte};setCaptures(arr);}
  function supprimerCapture(i){setCaptures(captures().filter((_,j)=>j!==i));}

  const aEnregistrer=(d,k)=>d[k]!==undefined&&(d[k]!==""||clesSuiviesRef.current.has(k));
  const noterEcrites=rows=>rows.forEach(r=>clesSuiviesRef.current.add(r.champ_id.slice("rapport_".length)));

  async function enregistrer(){
    if(!ficheId)return;
    setSaving(true);
    try{
      const rows=Object.keys(data).filter(k=>aEnregistrer(data,k)).map(k=>({fiche_id:ficheId,champ_id:"rapport_"+k,valeur:String(data[k])}));
      if(rows.length>0)await db.upsert("fiche_valeurs",rows,"fiche_id,champ_id");
      noterEcrites(rows);
      setSaved(true);setTimeout(()=>setSaved(false),3000);
    }catch(e){alert("Erreur enregistrement : "+e.message);}
    setSaving(false);
  }

  // « Rapport enregistré et terminé » (et « Rouvrir ») : enregistre tout le rapport puis pose ou retire la marque rapport_termine (+ sa date)
  async function terminer(oui){
    if(!ficheId||saving)return;
    setSaving(true);setNoteStatut("");
    try{
      const d2={...data};
      if(oui){d2.termine="Oui";d2.termine_le=dateIso(new Date());}else{delete d2.termine;delete d2.termine_le;}
      const rows=Object.keys(d2).filter(k=>aEnregistrer(d2,k)).map(k=>({fiche_id:ficheId,champ_id:"rapport_"+k,valeur:String(d2[k])}));
      if(rows.length>0)await db.upsert("fiche_valeurs",rows,"fiche_id,champ_id");
      noterEcrites(rows);
      if(!oui)await db.del("fiche_valeurs","?fiche_id=eq."+ficheId+"&champ_id=in.(rapport_termine,rapport_termine_le)");
      setData(d2);
      if(oui&&statutChantier==="Rapport_a_faire"&&onStatutChange){await onStatutChange(ficheId,"Termine");setNoteStatut("La fiche est passée de « Rapport à faire » à « Terminé » dans le Planning.");}
      setSaved(true);setTimeout(()=>setSaved(false),3000);
    }catch(e){alert("Erreur enregistrement : "+e.message);}
    setSaving(false);
  }

  function apercu(){
    apercuRapport(v,data,photosResolved);
  }

  async function exporterWord(){
    setExportingWord(true);
    try{
      await exporterRapportDocx(v,data,photosResolved,(v.de||"rapport"));
    }catch(e){alert("Erreur export Word : "+e.message);}
    setExportingWord(false);
  }

  async function memoriserMateriel(){
    try{await db.upsert("parametres_app",[{cle:"rapport_materiel_controle",valeur:data.materiel_controle||""}],"cle");setModeleOk(true);setTimeout(()=>setModeleOk(false),2500);}
    catch(e){alert("Erreur : "+e.message);}
  }

  const photosAuto=RAPPORT_PHOTO_SLOTS.filter(s=>s.categorie&&!s.dip&&!s.pompe&&!s.vent);
  const photoApres=RAPPORT_PHOTO_SLOTS.find(s=>s.key==="apres");
  const techsList=techs||[];

  if(loading)return <div style={{textAlign:"center",padding:60,color:"#9CA3AF"}}>Chargement…</div>;

  // captures d'appareil (moteur, pompe, ventilateur avec moteur)
  const carteCaptures=(
    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 4px"}}>Rapport électrique — captures d'appareil (ADX, RLC, Hipot, Surge…)</p>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"0 0 12px"}}>Les captures ADX de la fiche (« Mesure ADX ») sont reprises d'office. Ajoutez-en d'autres si nécessaire, avec un court commentaire pour chacune.</p>
      {adxFiche.filter(c=>!c.masque).map(c=>(
        <div key={c.cle} style={{display:"flex",flexWrap:"wrap",gap:10,alignItems:"center",marginBottom:8,padding:"6px 8px",background:"#EEF4FF",borderRadius:8}}>
          <div style={{textAlign:"center"}}>
            <img src={c.url} alt="capture ADX de la fiche" style={{width:70,height:52,objectFit:"cover",borderRadius:6,border:"1px solid #E2E6EA",cursor:"pointer",display:"block"}} onClick={()=>window.open(c.url,"_blank")}/>
            <span style={{fontSize:10,color:"#6B7280"}}>de la fiche</span>
          </div>
          <div style={{display:"flex",gap:10,alignItems:"center",flex:"1 1 180px",minWidth:0}}>
            <input type="text" value={c.caption} onChange={e=>majAdxFiche(c.cle,{caption:e.target.value})} placeholder="Commentaire (optionnel)..." style={{...S.inp,flex:1,minWidth:0}}/>
            <button type="button" title="Retirer du rapport (la photo reste sur la fiche)" onClick={()=>majAdxFiche(c.cle,{masque:true})} style={{background:"#FFF5F5",border:"1px solid #D73A49",borderRadius:6,color:"#D73A49",padding:"6px 10px",cursor:"pointer"}}>✕</button>
          </div>
        </div>
      ))}
      {adxFiche.some(c=>c.masque)&&<button type="button" style={{...S.p2,fontSize:12,padding:"6px 12px",marginBottom:8}} onClick={()=>upd("adx_fiche",JSON.stringify(Object.fromEntries(Object.entries(reglagesAdxFiche(data)).map(([k,r])=>[k,{...r,masque:false}]))))}>↩ Remettre les captures de la fiche retirées ({adxFiche.filter(c=>c.masque).length})</button>}
      {captures().map((c,i)=>(
        <div key={i} style={{display:"flex",gap:10,alignItems:"center",marginBottom:8,padding:"6px 8px",background:"#F8F9FA",borderRadius:8}}>
          <img src={c.url} alt="capture" style={{width:70,height:52,objectFit:"cover",borderRadius:6,border:"1px solid #E2E6EA",cursor:"pointer"}} onClick={()=>window.open(c.url,"_blank")}/>
          <input type="text" value={c.caption||""} onChange={e=>majCaption(i,e.target.value)} placeholder="Commentaire (optionnel)..." style={{...S.inp,flex:1}}/>
          <button onClick={()=>supprimerCapture(i)} style={{background:"#FFF5F5",border:"1px solid #D73A49",borderRadius:6,color:"#D73A49",padding:"6px 10px",cursor:"pointer"}}>✕</button>
        </div>
      ))}
      {ficheId?<SourcesPhoto multiple={false} occupe={uploading==="capture"} onFichiers={fs=>ajouterCapture(fs[0])} styleBouton={S.p2}/>:<span style={{fontSize:11,color:"#9CA3AF"}}>Enregistrez d'abord la fiche pour ajouter une capture.</span>}
    </div>
  );

  return(<LegendesCtx.Provider value={legendes}><div style={{maxWidth:"var(--lp,820px)",margin:"0 auto",padding:"20px 16px"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16,flexWrap:"wrap",gap:10}}>
      <h2 style={{fontSize:20,fontWeight:700,margin:0}}>📧 Rapport client — {v.client||"—"} / {v.de||"—"}</h2>
      <button style={S.p2} onClick={onRetour}>← Retour</button>
    </div>
    {photos.some(estArchivee)&&<div style={{...S.alert,marginBottom:14,background:"#F0FDFA",borderColor:"#0D9488",color:"#0F766E"}}>📦 Des photos de cette fiche sont archivées : ouvrez la fiche et touchez « Ramener les photos » avant de faire le rapport.</div>}

    {!ficheId&&<div style={{...S.alert,marginBottom:14}}>⚠ Enregistrez au moins une étape de la fiche avant de remplir le rapport.</div>}
    {saved&&<div style={S.ok}>✅ Rapport enregistré.</div>}
    {data.termine==="Oui"&&<div style={{...S.ok,background:"#F0FFF4",border:"1.5px solid #22863A",color:"#1B6B2E",fontWeight:700}}>✅ Rapport enregistré et terminé{/^\d{4}-\d{2}-\d{2}$/.test(data.termine_le||"")?" le "+new Date(data.termine_le+"T00:00:00").toLocaleDateString("fr-FR"):""}</div>}

    {typeMateriel==="Pompe"&&<div style={S.card}>
      <label style={S.lbl}>Type de pompe *</label>
      <select value={estPompeDip(v)?"DIP":String(v.famille_pompe||"").indexOf("Autre")===0?"Autre":""} onChange={e=>changerFamillePompe(e.target.value)} style={{...S.sel,maxWidth:260}} aria-label="Type de pompe">
        <option value="">— Sélectionner</option><option value="DIP">DIP</option><option value="Autre">Autre pompe</option>
      </select>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"8px 0 0"}}>DIP : rapport de travaux (relevés en photo et conclusion). Autre pompe : rapport d'entretien ou d'expertise (choix ci-dessous), modifiable depuis la page Maintenance. Le choix se fait aussi dans l'étape « Entrée » de la fiche.</p>
    </div>}
    {pompeAutre&&<div style={{...S.card,border:"1.5px solid #1B4F8A"}}>
      <label style={S.lbl}>Nature du rapport *</label>
      <select value={data.nature_rapport||""} onChange={e=>changerNature(e.target.value)} style={{...S.sel,maxWidth:420}} aria-label="Nature du rapport">
        <option value="">— Choisir (par défaut : entretien)</option>
        <option value="entretien">Rapport de travaux (entretien réalisé)</option>
        <option value="expertise">Rapport d'expertise (diagnostic, sans travaux)</option>
      </select>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"8px 0 0"}}>Entretien : conclusion « conforme », certifié conforme par… et vérifié par… Expertise : constat, causes et préconisation, sans certification. Tout est repris de la fiche ; complétez ici ce qu'elle ne contient pas, supprimez ce qui ne sert pas (sections décochées, textes vidés).</p>
    </div>}
    {vent&&<div style={{...S.card,border:"1.5px solid #1B4F8A"}}>
      <label style={S.lbl}>Nature du rapport *</label>
      <select value={data.nature_rapport||""} onChange={e=>changerNatureVentilateur(e.target.value)} style={{...S.sel,maxWidth:420}} aria-label="Nature du rapport">
        <option value="">— Choisir (par défaut : entretien)</option>
        <option value="entretien">Rapport de travaux (entretien réalisé)</option>
        <option value="expertise">Rapport d'expertise (diagnostic, sans travaux)</option>
      </select>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"8px 0 0"}}>Tout est repris de la fiche{ventSeul?" (ventilateur seul : aucune partie moteur)":""} ; complétez ici ce qu'elle ne contient pas, supprimez ce qui ne sert pas (sections décochées, textes vidés).</p>
    </div>}
    {(!generique||pompeAutre||vent)&&<div style={{...S.card,border:"1.5px solid #1B4F8A"}}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 4px"}}>Sections à inclure dans ce rapport</p>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"0 0 12px"}}>{vent?"Informations chantier et sommaire sont toujours inclus.":"Informations chantier, sommaire et norme ISO sont toujours inclus."} Décochez ce qui ne s'applique pas à cette intervention.</p>
      {(vent?RAPPORT_SECTIONS_VENTILATEUR.filter(x=>!(ventSeul&&x.key==="electrique")):pompeAutre?(estSansMoteur(v)?sectionsPompeSeule(RAPPORT_SECTIONS_POMPE):RAPPORT_SECTIONS_POMPE):RAPPORT_SECTIONS).map(s=>(
        <label key={s.key} style={{display:"flex",alignItems:"center",gap:8,fontSize:13,marginBottom:6,cursor:"pointer"}}>
          <input type="checkbox" checked={sectionActive(s.key)} onChange={()=>toggleSection(s.key)}/>
          {s.label}
        </label>
      ))}
    </div>}

    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 10px"}}>Informations chantier (à remplir)</p>
      <div style={{marginBottom:10}}><label style={S.lbl}>Mois/année (page de garde)</label><input type="text" value={data.mois_annee||""} onChange={e=>upd("mois_annee",e.target.value)} placeholder="MM/AAAA" style={S.inp}/></div>
      <div style={{marginBottom:10}}><label style={S.lbl}>Adresse du chantier</label><input type="text" value={data.adresse_chantier||""} onChange={e=>upd("adresse_chantier",e.target.value)} style={S.inp}/></div>
      <div style={{marginBottom:10}}><label style={S.lbl}>Contact sur place</label><input type="text" value={data.contact||""} onChange={e=>upd("contact",e.target.value)} style={S.inp}/></div>
      <div style={{marginBottom:10}}><label style={S.lbl}>{pompeAutre||vent?"N° de commande client":"N° / date commande achat"}</label><input type="text" value={data.commande_achat||""} onChange={e=>upd("commande_achat",e.target.value)} placeholder="Ex : 5249029 / 12.06.2026" style={S.inp}/></div>
      <div style={{marginBottom:10}}><label style={S.lbl}>Bordereau d'expédition</label><input type="text" value={data.bordereau||""} onChange={e=>upd("bordereau",e.target.value)} style={S.inp}/></div>
      <div style={{marginBottom:10}}><label style={S.lbl}>{pompeAutre||vent?(nature==="expertise"?"Date d'intervention":"Date de mise à disposition en agence"):"Départ de nos ateliers (date)"}</label><input type="date" value={data.date_depart||""} onChange={e=>upd("date_depart",e.target.value)} style={{...S.inp,maxWidth:200}}/></div>
      <div style={{marginBottom:0}}><label style={S.lbl}>Descriptif des travaux réalisés</label><textarea value={data.descriptif_travaux||""} onChange={e=>upd("descriptif_travaux",e.target.value)} style={{...S.inp,minHeight:60,resize:"vertical",fontFamily:"inherit"}}/></div>
    </div>

    {(pompeAutre||vent)&&<div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 4px"}}>Relevé d'information</p>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"0 0 10px"}}>{vent?(ventSeul?"Le ventilateur (type, plaque, sens de rotation, dimensions) est repris de la fiche.":"Ventilateur (type, plaque, sens de rotation, dimensions) et moteur sont repris de la fiche."):estSansMoteur(v)?"La pompe (marque, type, n° de série, plaque) est reprise de la fiche.":"Moteur et pompe (marque, type, n° de série, plaques) sont repris de la fiche."}</p>
      <label style={S.lbl}>Remarque sur l'ensemble (âge, état général, conseil…)</label>
      <textarea value={data.remarque_releve||""} onChange={e=>upd("remarque_releve",e.target.value)} placeholder={vent?"Ex : L'ensemble reste en bon état, prévoir un contrôle des courroies dans six mois.":"Ex : L'ensemble date de 2005 mais reste conforme, prévoir une pompe neuve lors du prochain entretien."} style={{...S.inp,minHeight:60,resize:"vertical",fontFamily:"inherit"}}/>
    </div>}
    <CarteRemarques v={v} data={data} upd={upd} meta={photosResolved._meta} nature={nature} avecDemande/>
    {dip&&<div style={{...S.card,border:"1.5px solid #1B4F8A"}}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 4px"}}>Rapport de travaux — pompe DIP</p>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"0 0 12px"}}>Les photos de la fiche (« Vue d'ensemble », « Plaque moteur », « Flasque avant ») sont reprises d'office ; touchez « Photo » ou « Fichier » pour en choisir une autre. Plaque du nouveau moteur : une 2e photo « Plaque moteur » dans la fiche est reprise, sinon ajoutez-la ici.</p>
      <div style={{display:"flex",flexWrap:"wrap",gap:16,marginBottom:12}}>
        {RAPPORT_PHOTO_SLOTS.filter(x=>x.dip).map(x=><BlocPhotoRapport key={x.key} slot={x} url={photosResolved[x.key]} ficheId={ficheId} uploading={uploading} onUpload={uploadManuel}/>)}
      </div>
      <div style={{marginBottom:10}}><label style={S.lbl}>Texte sous « Pompe »</label><input type="text" value={data.dip_pompe_texte||""} onChange={e=>upd("dip_pompe_texte",e.target.value)} style={S.inp}/></div>
      <div><label style={S.lbl}>Conclusion (une phrase par ligne)</label><textarea value={data.dip_conclusion||""} onChange={e=>upd("dip_conclusion",e.target.value)} style={{...S.inp,minHeight:130,resize:"vertical",fontFamily:"inherit"}}/></div>
    </div>}
    {dip&&carteCaptures}

    {(!generique||pompeAutre)&&<>
    {pompeAutre&&<div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 4px"}}>📷 Photos du rapport</p>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"0 0 12px"}}>Les photos de la fiche sont reprises d'après leur catégorie (plaques, captures SKF, « Divers » pour les photos après démontage) ; sinon touchez « Photo » ou « Fichier ». Un rapport peut ne pas toutes les utiliser.</p>
      <div style={{display:"flex",flexWrap:"wrap",gap:16}}>
        {["pompe_vue","plaque_moteur","plaque_pompe","skf_av_dem","skf_ar_dem","skf_av_p","skf_ar_p","stator_av","stator_ar","skf_av_ms","skf_ar_ms","skf_av_rem","skf_ar_rem","pompe_banc","pompe_courbe","pompe_dem1","pompe_dem2","pompe_dem3","pompe_dem4","apres"].map(k=>RAPPORT_PHOTO_SLOTS.find(x=>x.key===k)).filter(Boolean).map(sl=><BlocPhotoRapport key={sl.key} slot={sl} url={photosResolved[sl.key]} ficheId={ficheId} uploading={uploading} onUpload={uploadManuel}/>)}
      </div>
    </div>}
    {!pompeAutre&&<div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 12px"}}>📷 Photos du rapport</p>
      <div style={{display:"flex",flexWrap:"wrap",gap:16}}>
        {photosAuto.map(s=><BlocPhotoRapport key={s.key} slot={s} url={photosResolved[s.key]} ficheId={ficheId} uploading={uploading} onUpload={uploadManuel}/>)}
      </div>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"10px 0 0"}}>Les photos déjà prises sur la fiche (catégories correspondantes) sont utilisées automatiquement. Sinon, ajoutez-les ici.</p>
    </div>}

    {carteCaptures}

    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 12px"}}>Vibration et mesures mécaniques</p>
      <div style={{marginBottom:12}}><label style={S.lbl}>Commentaire — vibration avant démontage</label><textarea value={data.commentaire_vibration_avant||""} onChange={e=>upd("commentaire_vibration_avant",e.target.value)} placeholder="Ex : Le moteur vibre au-dessus de la norme..." style={{...S.inp,minHeight:50,resize:"vertical",fontFamily:"inherit"}}/></div>
      <LigneVerdict label={"Portée interne avant (arbre) : "+(v.mesure_arbre_av||"—")+" mm"} rk="verdict_arbre_av" data={data} upd={upd}/>
      <LigneVerdict label={"Portée extérieure avant (flasque) : "+(v.mesure_flasque_av||"—")+" mm"} rk="verdict_flasque_av" data={data} upd={upd}/>
      <LigneVerdict label={"Portée interne arrière (arbre) : "+(v.mesure_arbre_ar||"—")+" mm"} rk="verdict_arbre_ar" data={data} upd={upd}/>
      <LigneVerdict label={"Portée extérieure arrière (flasque) : "+(v.mesure_flasque_ar||"—")+" mm"} rk="verdict_flasque_ar" data={data} upd={upd}/>
      <div style={{marginTop:6,marginBottom:10}}><label style={S.lbl}>Commentaire — roulements</label><textarea value={data.commentaire_roulements||""} onChange={e=>upd("commentaire_roulements",e.target.value)} placeholder="Ex : La quantité de graisse est correcte, les roulements sont usés..." style={{...S.inp,minHeight:50,resize:"vertical",fontFamily:"inherit"}}/></div>
      <div style={{marginBottom:0}}><label style={S.lbl}>Légende — photos chignon/arrière</label><input type="text" value={data.commentaire_demontage||""} onChange={e=>upd("commentaire_demontage",e.target.value)} style={S.inp}/></div>
    </div>

    {pompeAutre&&<div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 4px"}}>Pression et essai en eau</p>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"0 0 10px"}}>Les pressions mesurées sont reprises de la fiche (delta = pression de pompe − pression de ville). Saisissez la pression attendue pour obtenir le verdict « dans la tolérance (± 10 %) » ; ajoutez la courbe constructeur et la photo du banc d'essai dans « Photos du rapport ».</p>
      <div style={{marginBottom:10}}><label style={S.lbl}>Pression attendue d'après la courbe constructeur (bar)</label><input type="text" inputMode="decimal" value={data.pression_attendue||""} onChange={e=>upd("pression_attendue",e.target.value.replace(/[^0-9.,]/g,""))} placeholder="Ex : 2,4" style={{...S.inp,maxWidth:200}}/></div>
      <div><label style={S.lbl}>Commentaire sur la pression</label><textarea value={data.commentaire_pression||""} onChange={e=>upd("commentaire_pression",e.target.value)} placeholder="Ex : Sur ce type de pompe, le jeu entre la roue et la volute crée des pertes de charge, ce qui est confirmé après démontage." style={{...S.inp,minHeight:60,resize:"vertical",fontFamily:"inherit"}}/></div>
    </div>}
    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 12px"}}>Conformité — électrique</p>
      <LigneVerdict label="Isolement entre enroulements (bobinage)" rk="verdict_bobinage" data={data} upd={upd}/>
      <LigneVerdict label="Isolement à la masse" rk="verdict_masse" data={data} upd={upd}/>
      <div style={{marginBottom:0}}><label style={S.lbl}>L'ensemble est (essais en charge)</label><input type="text" value={data.ensemble_libre||""} onChange={e=>upd("ensemble_libre",e.target.value)} style={S.inp}/></div>
    </div>

    {pompeAutre?<div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 12px"}}>Conclusion</p>
      <LigneVerdict label="La partie mécanique est…" rk="verdict_meca" data={data} upd={upd}/>
      <LigneVerdict label="La partie bobinage ADX est…" rk="verdict_elec" data={data} upd={upd}/>
      <LigneVerdict label={nature==="expertise"?"La partie hydraulique est…":"La partie hydraulique après entretien est…"} rk="verdict_hydraulique" data={data} upd={upd}/>
      <LigneVerdict label="Peinture et contrôle qualité…" rk="verdict_cq" data={data} upd={upd}/>
      <label style={{display:"flex",alignItems:"center",gap:8,fontSize:13,margin:"4px 0 12px",cursor:"pointer"}}><input type="checkbox" checked={data.bouchon_stockage==="Oui"} onChange={e=>upd("bouchon_stockage",e.target.checked?"Oui":"")}/> Bouchon de stockage mis en place</label>
      <div style={{marginBottom:10}}><label style={S.lbl}>Conclusion libre (une phrase par ligne)</label><textarea value={data.conclusion_pompe||""} onChange={e=>upd("conclusion_pompe",e.target.value)} placeholder={nature==="expertise"?"Ex : Lors des essais en eau, l'ensemble vibre anormalement à 4,1 et 5,6 mm/s au lieu de 3 mm/s suivant la norme.\nAprès ouverture, la roue de pompe a frotté d'où la pression trop élevée lors des essais.":"Ex : Après entretien, le moteur est en parfait état.\nIl n'y a aucune fuite au niveau de la garniture et la pression est dans les normes."} style={{...S.inp,minHeight:110,resize:"vertical",fontFamily:"inherit"}}/></div>
      <div style={{marginBottom:10}}><label style={S.lbl}>Préconisation</label>
        <select value={String(data.preconisation||"").indexOf("Autre:")===0?"Autre":(data.preconisation||"")} onChange={e=>upd("preconisation",e.target.value==="Autre"?"Autre:":e.target.value)} style={{...S.sel,maxWidth:360}} aria-label="Préconisation">
          <option value="">— Aucune</option><option value="Entretien préconisé">Entretien préconisé</option><option value="Entretien non préconisé">Entretien non préconisé</option><option value="Remplacement préconisé">Remplacement préconisé</option><option value="Autre">Autre…</option>
        </select>
        {String(data.preconisation||"").indexOf("Autre:")===0&&<input type="text" value={String(data.preconisation).replace("Autre:","")} onChange={e=>upd("preconisation","Autre:"+e.target.value)} placeholder="Préciser…" style={{...S.inp,marginTop:6}}/>}
      </div>
      {nature!=="expertise"&&<div style={{marginBottom:10}}><label style={S.lbl}>Départ de nos ateliers — contrôle final</label><textarea value={data.commentaire_apres||""} onChange={e=>upd("commentaire_apres",e.target.value)} style={{...S.inp,minHeight:50,resize:"vertical",fontFamily:"inherit"}}/></div>}
    </div>:<div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 12px"}}>Conclusion</p>
      <LigneVerdict label="Le moteur est … mécaniquement" rk="verdict_meca" data={data} upd={upd}/>
      <LigneVerdict label="Le moteur est … électriquement" rk="verdict_elec" data={data} upd={upd}/>
      <div style={{marginBottom:10}}><label style={S.lbl}>Départ de nos ateliers — contrôle final</label><textarea value={data.commentaire_apres||""} onChange={e=>upd("commentaire_apres",e.target.value)} placeholder="Ex : L'arbre est protégé et le serrage de la boîte à bornes a été vérifié." style={{...S.inp,minHeight:50,resize:"vertical",fontFamily:"inherit"}}/></div>
      <div style={{marginBottom:0}}><BlocPhotoRapport slot={photoApres} url={photosResolved.apres} ficheId={ficheId} uploading={uploading} onUpload={uploadManuel}/></div>
    </div>}
    </>}

    {vent&&<>
    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 4px"}}>📷 Photos du rapport</p>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"0 0 12px"}}>Les photos de la fiche sont reprises d'après leur catégorie (vue d'ensemble, plaques, captures SKF, « Divers » pour les photos après démontage, matériel fini) ; sinon touchez « Photo » ou « Fichier ». Un rapport peut ne pas toutes les utiliser.</p>
      <div style={{display:"flex",flexWrap:"wrap",gap:16}}>
        {PHOTOS_VENTILATEUR.filter(k=>!(ventSeul&&PHOTOS_MOTEUR_VENTILATEUR.includes(k))).map(k=>RAPPORT_PHOTO_SLOTS.find(x=>x.key===k)).map(sl=><BlocPhotoRapport key={sl.key} slot={sl} url={photosResolved[sl.key]} ficheId={ficheId} uploading={uploading} onUpload={uploadManuel}/>)}
      </div>
    </div>

    {!ventSeul&&carteCaptures}

    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 12px"}}>Vibration et mesures mécaniques</p>
      <div style={{marginBottom:12}}><label style={S.lbl}>Commentaire — essai à l'arrivée</label><textarea value={data.commentaire_vibration_avant||""} onChange={e=>upd("commentaire_vibration_avant",e.target.value)} placeholder="Ex : Le ventilateur vibre au-dessus de la norme à cause d'un balourd de la turbine." style={{...S.inp,minHeight:50,resize:"vertical",fontFamily:"inherit"}}/></div>
      <LigneVerdict label={"Portée de l'arbre du ventilateur : "+(v.mesure_arbre_v||"—")+" mm"} rk="verdict_arbre_v" data={data} upd={upd}/>
      {!ventSeul&&<>
        <LigneVerdict label={"Moteur — portée interne avant (arbre) : "+(v.mesure_arbre_av||"—")+" mm"} rk="verdict_arbre_av" data={data} upd={upd}/>
        <LigneVerdict label={"Moteur — portée extérieure avant (flasque) : "+(v.mesure_flasque_av||"—")+" mm"} rk="verdict_flasque_av" data={data} upd={upd}/>
        <LigneVerdict label={"Moteur — portée interne arrière (arbre) : "+(v.mesure_arbre_ar||"—")+" mm"} rk="verdict_arbre_ar" data={data} upd={upd}/>
        <LigneVerdict label={"Moteur — portée extérieure arrière (flasque) : "+(v.mesure_flasque_ar||"—")+" mm"} rk="verdict_flasque_ar" data={data} upd={upd}/>
        <div style={{marginTop:6,marginBottom:10}}><label style={S.lbl}>Commentaire — roulements du moteur</label><textarea value={data.commentaire_roulements||""} onChange={e=>upd("commentaire_roulements",e.target.value)} style={{...S.inp,minHeight:50,resize:"vertical",fontFamily:"inherit"}}/></div>
      </>}
      <div style={{marginTop:6,marginBottom:0}}><label style={S.lbl}>Commentaire — démontage</label><input type="text" value={data.commentaire_demontage||""} onChange={e=>upd("commentaire_demontage",e.target.value)} style={S.inp}/></div>
    </div>

    {!ventSeul&&<div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 12px"}}>Conformité — électrique</p>
      <LigneVerdict label="Isolement entre enroulements (bobinage)" rk="verdict_bobinage" data={data} upd={upd}/>
      <LigneVerdict label="Isolement à la masse" rk="verdict_masse" data={data} upd={upd}/>
      <div style={{marginBottom:0}}><label style={S.lbl}>L'ensemble est (essais en charge)</label><input type="text" value={data.ensemble_libre||""} onChange={e=>upd("ensemble_libre",e.target.value)} style={S.inp}/></div>
    </div>}

    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 12px"}}>Conclusion</p>
      <LigneVerdict label="La partie ventilation est…" rk="verdict_ventilation" data={data} upd={upd}/>
      {!ventSeul&&<>
        <LigneVerdict label="La partie mécanique du moteur est…" rk="verdict_meca" data={data} upd={upd}/>
        <LigneVerdict label="La partie bobinage ADX est…" rk="verdict_elec" data={data} upd={upd}/>
      </>}
      <LigneVerdict label="Peinture et contrôle qualité…" rk="verdict_cq" data={data} upd={upd}/>
      <div style={{marginBottom:10}}><label style={S.lbl}>Conclusion libre (une phrase par ligne)</label><textarea value={data.conclusion_ventilateur||""} onChange={e=>upd("conclusion_ventilateur",e.target.value)} placeholder={nature==="expertise"?"Ex : La turbine est corrodée et déséquilibrée, d'où les vibrations constatées à l'arrivée.":"Ex : Après entretien, le ventilateur tourne sans vibration ni bruit anormal."} style={{...S.inp,minHeight:80,resize:"vertical",fontFamily:"inherit"}}/></div>
      <div style={{marginBottom:10}}><label style={S.lbl}>{nature==="expertise"?"Travaux préconisés":"Travaux réalisés"} (une ligne par travail)</label><textarea value={data.travaux_rapport||""} onChange={e=>upd("travaux_rapport",e.target.value)} style={{...S.inp,minHeight:80,resize:"vertical",fontFamily:"inherit"}}/>
        <p style={{fontSize:11,color:"#9CA3AF",margin:"4px 0 0"}}>Repris des notes de la fiche (« Travaux {nature==="expertise"?"conseillés":"effectués"} ») : relisez-les avant d'envoyer le rapport.</p></div>
      <div style={{marginBottom:10}}><label style={S.lbl}>Préconisation</label>
        <select value={String(data.preconisation||"").indexOf("Autre:")===0?"Autre":(data.preconisation||"")} onChange={e=>upd("preconisation",e.target.value==="Autre"?"Autre:":e.target.value)} style={{...S.sel,maxWidth:360}} aria-label="Préconisation">
          <option value="">— Aucune</option><option value="Entretien préconisé">Entretien préconisé</option><option value="Entretien non préconisé">Entretien non préconisé</option><option value="Remplacement préconisé">Remplacement préconisé</option><option value="Autre">Autre…</option>
        </select>
        {String(data.preconisation||"").indexOf("Autre:")===0&&<input type="text" value={String(data.preconisation).replace("Autre:","")} onChange={e=>upd("preconisation","Autre:"+e.target.value)} placeholder="Préciser…" style={{...S.inp,marginTop:6}}/>}
      </div>
      {nature!=="expertise"&&<div style={{marginBottom:0}}><label style={S.lbl}>Départ de nos ateliers — contrôle final</label><textarea value={data.commentaire_apres||""} onChange={e=>upd("commentaire_apres",e.target.value)} style={{...S.inp,minHeight:50,resize:"vertical",fontFamily:"inherit"}}/></div>}
    </div>
    </>}

    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 12px"}}>Signatures</p>
      {!((pompeAutre||vent)&&nature==="expertise")&&<div style={{marginBottom:10}}><label style={S.lbl}>{pompeAutre||vent?"Certifié conforme par":"Entretien certifié conforme par"}</label><ChampTechniciensMultiples valeur={data.certifie_par||""} onChange={nv=>upd("certifie_par",nv)} techs={techsList}/></div>}
      <div style={{marginBottom:10}}><label style={S.lbl}>{(pompeAutre||vent)&&nature==="expertise"?"Expertise réalisée par":"Rapport réalisé par"}</label><ChampTechniciensMultiples valeur={data.realise_par||""} onChange={nv=>upd("realise_par",nv)} techs={techsList}/></div>
      {(pompeAutre||vent)&&<div style={{marginBottom:10}}><label style={S.lbl}>Vérifié par</label><ChampTechniciensMultiples valeur={data.verifie_par||""} onChange={nv=>upd("verifie_par",nv)} techs={techsList}/></div>}
      <div style={{marginBottom:0}}><label style={S.lbl}>Date du rapport</label><input type="date" value={data.date||""} onChange={e=>upd("date",e.target.value)} style={{...S.inp,maxWidth:200}}/></div>
    </div>

    {!dip&&<div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 4px"}}>Matériel de contrôle utilisé — dates de validité</p>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"0 0 10px"}}>Imprimé en fin de rapport, une ligne par appareil. Vérifiez les dates avant chaque envoi.</p>
      <textarea value={data.materiel_controle||""} onChange={e=>upd("materiel_controle",e.target.value)} style={{...S.inp,minHeight:110,resize:"vertical",fontFamily:"inherit"}}/>
      <div style={{display:"flex",alignItems:"center",gap:10,marginTop:8,flexWrap:"wrap"}}>
        {/* pas depuis une pompe sans moteur : sa liste raccourcie remplacerait la liste habituelle des moteurs */}{!estSansMoteur(v)&&<button type="button" style={{...S.p2,fontSize:12,padding:"6px 12px"}} onClick={memoriserMateriel}>💾 Garder cette liste comme liste habituelle</button>}
        {modeleOk&&<span style={{fontSize:12,color:"#22863A"}}>✓ Liste mémorisée pour les prochains rapports</span>}
      </div>
    </div>}

    <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:14}}>
      <button style={S.p2} onClick={enregistrer} disabled={saving||!ficheId}>{saving?"💾 ...":"💾 Enregistrer le rapport"}</button>
      <button style={S.p1} onClick={apercu}>👁 Aperçu</button>
      <button style={{...S.p1,background:"#22863A"}} onClick={exporterWord} disabled={exportingWord}>{exportingWord?"⏳ ...":"📝 Exporter en Word"}</button>
    </div>
    <div style={{marginBottom:30}}><BlocRapportTermine termine={data.termine==="Oui"} termineLe={data.termine_le} statutChantier={statutChantier} occupe={saving} peut={!!ficheId} onTerminer={terminer} note={noteStatut}/></div>
  </div>
  <FenetreLegende L={legendes} Dictee={BoutonDictee}/>
  </LegendesCtx.Provider>);
}

// ─── RAPPORT CLIENT (cheminée de freinage, PMV Rail) ───────────────────────
// Même principe que le rapport moteur : on reprend tout ce que la fiche contient, on complète ici ce qu'elle ne contient pas (plaques, remarques, conformités), puis aperçu / PDF et Word.
// Les réponses de ce formulaire sont rangées avec la fiche sous le préfixe « rapportch_ » (aucune confusion avec les champs de la fiche).
const PREFIXE_RAPPORT_CHEMINEE="rapportch_";

function ListePhotosRapport({serie,urlsFiche,urlsMain,ficheId,uploading,onAjouter,onRetirer}){
  const [vue,setVue]=useState(null);
  const miniature=(url,retirable,i)=>(<div key={url+i} style={{position:"relative"}}>
    <img src={url} alt={serie.label} style={{width:110,height:80,objectFit:"cover",borderRadius:6,border:"1px solid #E2E6EA",cursor:"pointer"}} onClick={()=>setVue(url)}/>
    {retirable&&<button type="button" onClick={()=>onRetirer(serie.key,url)} title="Retirer cette photo du rapport" style={{position:"absolute",top:2,right:2,background:"#FFF5F5",border:"1px solid #D73A49",borderRadius:6,color:"#D73A49",padding:"0 6px",cursor:"pointer",fontSize:12}}>✕</button>}
  </div>);
  return(<div style={{marginBottom:14}}>
    <label style={S.lbl}>{serie.label}</label>
    <div style={{display:"flex",flexWrap:"wrap",gap:10,alignItems:"center",marginTop:4}}>
      {urlsFiche.map((u,i)=>miniature(u,false,i))}
      {urlsMain.map((u,i)=>miniature(u,true,i+100))}
      {vue&&<Visionneuse photos={[{url:vue,categorie_nom:serie.label}]} index={0} onIndex={()=>{}} onFermer={()=>setVue(null)}/>}
      {urlsFiche.length+urlsMain.length===0&&<span style={{fontSize:11,color:"#9CA3AF"}}>Aucune photo</span>}
    </div>
    <div style={{marginTop:6}}>{ficheId?<SourcesPhoto multiple={false} petit occupe={uploading==="serie_"+serie.key} onFichiers={fs=>onAjouter(serie.key,fs[0])} styleBouton={S.p2}/>:null}</div>
  </div>);
}

function PageRapportCheminee({ficheId,techs,onRetour,statutChantier,onStatutChange}){
  const [noteStatut,setNoteStatut]=useState("");
  const legendes=useLegendes("fiche_valeurs",ficheId);
  const [loading,setLoading]=useState(true);
  const [v,setV]=useState({});
  const [photos,setPhotos]=useState([]);
  const [data,setData]=useState({});
  const [saving,setSaving]=useState(false);
  const [saved,setSaved]=useState(false);
  const [uploading,setUploading]=useState(null);
  const [exportingWord,setExportingWord]=useState(false);
  const [modeleOk,setModeleOk]=useState(false);

  useEffect(()=>{
    if(!ficheId){setLoading(false);return;}
    setLoading(true);
    Promise.all([
      db.get("fiche_valeurs","?fiche_id=eq."+ficheId),
      db.get("fiche_photos","?fiche_id=eq."+ficheId+"&order=created_at"),
      chargerParamsApp(),
    ]).then(async([valeurs,fotos,params])=>{
      const vv={};
      if(Array.isArray(valeurs))valeurs.forEach(r=>{vv[r.champ_id]=r.valeur;});
      await completerDateFin(ficheId,vv);
      setV(vv);
      if(Array.isArray(fotos))setPhotos(fotos.map(p=>({...p,url:db.photoUrl(p.storage_path)})));
      // proposé d'après la fiche, puis ce qui a déjà été enregistré dans ce rapport
      const d=valeursDepartRapportCheminee(vv);
      Object.keys(vv).forEach(k=>{if(k.indexOf(PREFIXE_RAPPORT_CHEMINEE)===0)d[k.slice(PREFIXE_RAPPORT_CHEMINEE.length)]=vv[k];});
      if(d.materiel_controle===undefined)d.materiel_controle=(params&&params.rapportch_materiel_controle)||MATERIEL_CHEMINEE_DEFAUT;
      setData(d);
      setLoading(false);
    });
  },[ficheId]);

  const cheminBase=cheminFiche(v).chemin;
  function upd(k,val){setData(p=>({...p,[k]:val}));}
  const resolues=resoudrePhotosCheminee(photos,data);
  resolues._meta={...metaRapport(TYPE_CHEMINEE,photos),legendes:legendes.textes};
  const listeMain=cle=>{try{const a=JSON.parse(data["liste_"+cle]||"[]");return Array.isArray(a)?a:[];}catch(e){return [];}};

  async function envoyer(file,nom){
    const ext=(file.name.split(".").pop()||"jpg").toLowerCase();
    const path=(cheminBase||"photos")+"/"+PREFIXE_RAPPORT_CHEMINEE+nom+"_"+Date.now()+"."+ext;
    await db.uploadPhoto(path,file);
    return db.photoUrl(path);
  }
  async function uploadManuel(cle,file){
    if(!file||!ficheId)return;
    setUploading(cle);
    try{const url=await envoyer(file,cle);upd("photo_"+cle+"_url",url);legendes.demander({url});}catch(e){alert("Erreur upload : "+e.message);}
    setUploading(null);
  }
  async function ajouterSerie(cle,file){
    if(!file||!ficheId)return;
    setUploading("serie_"+cle);
    try{const url=await envoyer(file,cle);upd("liste_"+cle,JSON.stringify([...listeMain(cle),url]));legendes.demander({url});}catch(e){alert("Erreur upload : "+e.message);}
    setUploading(null);
  }
  function retirerSerie(cle,url){upd("liste_"+cle,JSON.stringify(listeMain(cle).filter(u=>u!==url)));}

  async function enregistrer(){
    if(!ficheId)return;
    setSaving(true);
    try{
      const rows=Object.keys(data).filter(k=>data[k]!==undefined&&(data[k]!==""||k==="demande_client"||CLES_NOTES.includes(k))).map(k=>({fiche_id:ficheId,champ_id:PREFIXE_RAPPORT_CHEMINEE+k,valeur:String(data[k])}));
      if(rows.length>0)await db.upsert("fiche_valeurs",rows,"fiche_id,champ_id");
      setSaved(true);setTimeout(()=>setSaved(false),3000);
    }catch(e){alert("Erreur enregistrement : "+e.message);}
    setSaving(false);
  }
  // « Rapport enregistré et terminé » (et « Rouvrir ») : même principe que le rapport moteur, sous le préfixe rapportch_
  async function terminer(oui){
    if(!ficheId||saving)return;
    setSaving(true);setNoteStatut("");
    try{
      const d2={...data};
      if(oui){d2.termine="Oui";d2.termine_le=dateIso(new Date());}else{delete d2.termine;delete d2.termine_le;}
      const rows=Object.keys(d2).filter(k=>d2[k]!==undefined&&(d2[k]!==""||k==="demande_client"||CLES_NOTES.includes(k))).map(k=>({fiche_id:ficheId,champ_id:PREFIXE_RAPPORT_CHEMINEE+k,valeur:String(d2[k])}));
      if(rows.length>0)await db.upsert("fiche_valeurs",rows,"fiche_id,champ_id");
      if(!oui)await db.del("fiche_valeurs","?fiche_id=eq."+ficheId+"&champ_id=in.("+PREFIXE_RAPPORT_CHEMINEE+"termine,"+PREFIXE_RAPPORT_CHEMINEE+"termine_le)");
      setData(d2);
      if(oui&&statutChantier==="Rapport_a_faire"&&onStatutChange){await onStatutChange(ficheId,"Termine");setNoteStatut("La fiche est passée de « Rapport à faire » à « Terminé » dans le Planning.");}
      setSaved(true);setTimeout(()=>setSaved(false),3000);
    }catch(e){alert("Erreur enregistrement : "+e.message);}
    setSaving(false);
  }
  async function exporterWord(){
    setExportingWord(true);
    try{await exporterRapportCheminee(v,data,resolues,(v.de||"rapport"));}catch(e){alert("Erreur export Word : "+e.message);}
    setExportingWord(false);
  }
  async function memoriserMateriel(){
    try{await db.upsert("parametres_app",[{cle:"rapportch_materiel_controle",valeur:data.materiel_controle||""}],"cle");setModeleOk(true);setTimeout(()=>setModeleOk(false),2500);}
    catch(e){alert("Erreur : "+e.message);}
  }

  const champTexte=(cle,label,placeholder,largeur)=>(<div style={{marginBottom:10}}><label style={S.lbl}>{label}</label><input type="text" value={data[cle]||""} onChange={e=>upd(cle,e.target.value)} placeholder={placeholder||""} style={{...S.inp,...(largeur?{maxWidth:largeur}:{})}}/></div>);
  const champVerdict=(cle,label)=>(<div style={{display:"flex",flexWrap:"wrap",gap:"6px 10px",alignItems:"center",marginBottom:10}}>
    <label style={{...S.lbl,margin:0,flex:"1 1 200px"}}>{label}</label>
    <select value={data[cle]||""} onChange={e=>upd(cle,e.target.value)} style={{...S.sel,flex:"1 1 200px",maxWidth:260}}><option value="">— ne pas afficher</option>{VERDICTS_CHEMINEE.map(o=><option key={o} value={o}>{o}</option>)}</select>
  </div>);
  const origine=v.cheminee_origine==="SNCF"?"SNCF":v.cheminee_origine==="IMATEQ"?"IMATEQ":null;
  const techsList=techs||[];

  if(loading)return <div style={{textAlign:"center",padding:60,color:"#9CA3AF"}}>Chargement…</div>;

  return(<LegendesCtx.Provider value={legendes}><div style={{maxWidth:"var(--lp,820px)",margin:"0 auto",padding:"20px 16px"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16,flexWrap:"wrap",gap:10}}>
      <h2 style={{fontSize:20,fontWeight:700,margin:0}}>📧 Rapport client cheminée — {v.client||"—"} / {v.de||"—"}</h2>
      <button style={S.p2} onClick={onRetour}>← Retour</button>
    </div>
    {photos.some(estArchivee)&&<div style={{...S.alert,marginBottom:14,background:"#F0FDFA",borderColor:"#0D9488",color:"#0F766E"}}>📦 Des photos de cette fiche sont archivées : ouvrez la fiche et touchez « Ramener les photos » avant de faire le rapport.</div>}
    {saved&&<div style={S.ok}>✅ Rapport enregistré.</div>}
    {data.termine==="Oui"&&<div style={{...S.ok,background:"#F0FFF4",border:"1.5px solid #22863A",color:"#1B6B2E",fontWeight:700}}>✅ Rapport enregistré et terminé{/^d{4}-d{2}-d{2}$/.test(data.termine_le||"")?" le "+new Date(data.termine_le+"T00:00:00").toLocaleDateString("fr-FR"):""}</div>}
    <div style={{...S.card,border:"1.5px solid #1B4F8A"}}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 4px"}}>Livret de rapport d'intervention{origine?" — cheminée "+origine:""}</p>
      <p style={{fontSize:11,color:"#6B7280",margin:0}}>Tout ce que la fiche contient (mesures, conformités, plaques, photos) est repris automatiquement. Complétez seulement ce qui est vide ci-dessous, puis vérifiez l'aperçu.{origine==="SNCF"?" Cheminée SNCF : le N° d'engin, le symbole, les numéros de gravure et le lot d'isolateurs sont ajoutés.":origine==="IMATEQ"?" Cheminée IMATEQ : N° de loco, nombre d'isolateurs changés.":""}</p>
    </div>

    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 10px"}}>Page de garde et identification</p>
      {champTexte("mois_annee","Mois/année (page de garde)","MM/AAAA",200)}
      {champTexte("contact","Contact (nom, affiché sous « Dates d'entrée »)","Ex : Jean Dupont",320)}
      <div style={{marginBottom:0}}><label style={S.lbl}>Descriptif des travaux réalisés</label><textarea value={data.descriptif_travaux||""} onChange={e=>upd("descriptif_travaux",e.target.value)} style={{...S.inp,minHeight:56,resize:"vertical",fontFamily:"inherit"}}/></div>
    </div>

    <CarteRemarques v={v} data={data} upd={upd} meta={resolues._meta}/>

    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 4px"}}>Relevé des plaques</p>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"0 0 10px"}}>À recopier depuis les photos des plaques (plaque jaune, plaque du ventilateur).</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:10}}>
        {champTexte("res_type","Résistance de freinage — type","BWD 143-1")}
        {champTexte("res_numero","Résistance de freinage — N° (Art.-Nr.)","Ex : 0272800 2")}
        {champTexte("vent_type","Ventilateur MDEXX — type","Ex : 2CS1632-4AB81-5JB7")}
        {champTexte("vent_numero","Ventilateur MDEXX — N° de fabrication","Ex : B202000152516003")}
      </div>
    </div>

    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 12px"}}>📷 Photos du rapport</p>
      <div style={{display:"flex",flexWrap:"wrap",gap:16}}>
        {PHOTOS_RAPPORT_CHEMINEE.map(s=><BlocPhotoRapport key={s.key} slot={s} url={resolues[s.key]} ficheId={ficheId} uploading={uploading} onUpload={uploadManuel}/>)}
      </div>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"10px 0 14px"}}>Les photos déjà prises sur la fiche (catégories correspondantes) sont utilisées automatiquement. Sinon, ajoutez-les ici.</p>
      {SERIES_RAPPORT_CHEMINEE.map(s=>{
        const dejaFiche=resoudrePhotosCheminee(photos,{})[s.key]||[];
        return <ListePhotosRapport key={s.key} serie={s} urlsFiche={dejaFiche} urlsMain={listeMain(s.key)} ficheId={ficheId} uploading={uploading} onAjouter={ajouterSerie} onRetirer={retirerSerie}/>;
      })}
    </div>

    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 12px"}}>Contrôle visuel</p>
      <div style={{marginBottom:0}}><label style={S.lbl}>Défauts constatés au déballage (une ligne par défaut ; vide = « Aucun défaut »)</label><textarea value={data.defauts_texte||""} onChange={e=>upd("defauts_texte",e.target.value)} style={{...S.inp,minHeight:60,resize:"vertical",fontFamily:"inherit"}}/></div>
    </div>

    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 12px"}}>Conformités et commentaires du moteur</p>
      {champVerdict("verdict_onde","Onde de choc (analyse moteur et ADX6)")}
      {champVerdict("verdict_portees","Valeurs des portées moteurs")}
      {champTexte("etat_rou_av","Roulement déposé côté commande — état","Ex : usure à 50%")}
      {champTexte("etat_rou_ar","Roulement déposé côté opposé commande — état","Ex : usure à 50%")}
      <div style={{marginBottom:10}}><label style={S.lbl}>Conclusion moteur</label><textarea value={data.conclusion_moteur||""} onChange={e=>upd("conclusion_moteur",e.target.value)} style={{...S.inp,minHeight:70,resize:"vertical",fontFamily:"inherit"}}/></div>
      {champVerdict("verdict_moteur","L'ensemble de la partie moteur / ventilateur est")}
    </div>

    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 4px"}}>Remarques de fin de rapport</p>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"0 0 10px"}}>Facultatif. Le déflecteur d'air manquant ou fourni par le client est signalé automatiquement en rouge.</p>
      <div style={{marginBottom:10}}><label style={S.lbl}>Attention (texte en rouge, une ligne par remarque)</label><textarea value={data.attention_rouge||""} onChange={e=>upd("attention_rouge",e.target.value)} placeholder="Ex : Le numéro de porte de la cheminée correspond à notre DV0033…" style={{...S.inp,minHeight:56,resize:"vertical",fontFamily:"inherit"}}/></div>
      {champTexte("transport_texte","Pour le transport (avec la photo « Transport »)","Ex : Les serrures sont dans un sac comme à l'arrivée.")}
    </div>

    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 12px"}}>Signatures</p>
      <div style={{marginBottom:10}}><label style={S.lbl}>Travaux et rapport réalisés par</label><ChampTechniciensMultiples valeur={data.realise_par||""} onChange={nv=>upd("realise_par",nv)} techs={techsList}/></div>
      <div style={{marginBottom:0}}><label style={S.lbl}>Vérification de l'ensemble (le premier signe les « par … » du rapport)</label><ChampTechniciensMultiples valeur={data.certifie_par||""} onChange={nv=>upd("certifie_par",nv)} techs={techsList}/></div>
    </div>

    <div style={S.card}>
      <p style={{fontSize:13,fontWeight:700,margin:"0 0 4px"}}>Matériel de contrôle utilisé — dates de validité</p>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"0 0 10px"}}>Imprimé en fin de rapport, une ligne par appareil. Vérifiez les dates avant chaque envoi.</p>
      <textarea value={data.materiel_controle||""} onChange={e=>upd("materiel_controle",e.target.value)} style={{...S.inp,minHeight:110,resize:"vertical",fontFamily:"inherit"}}/>
      <div style={{display:"flex",alignItems:"center",gap:10,marginTop:8,flexWrap:"wrap"}}>
        <button type="button" style={{...S.p2,fontSize:12,padding:"6px 12px"}} onClick={memoriserMateriel}>💾 Garder cette liste comme liste habituelle</button>
        {modeleOk&&<span style={{fontSize:12,color:"#22863A"}}>✓ Liste mémorisée pour les prochains rapports</span>}
      </div>
    </div>

    <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:30}}>
      <button style={S.p2} onClick={enregistrer} disabled={saving||!ficheId}>{saving?"💾 ...":"💾 Enregistrer le rapport"}</button>
      <button style={S.p1} onClick={()=>apercuRapportCheminee(v,data,resolues)}>👁 Aperçu</button>
      <button style={{...S.p1,background:"#22863A"}} onClick={exporterWord} disabled={exportingWord}>{exportingWord?"⏳ ...":"📝 Exporter en Word"}</button>
    </div>
    <div style={{marginBottom:30}}><BlocRapportTermine termine={data.termine==="Oui"} termineLe={data.termine_le} statutChantier={statutChantier} occupe={saving} peut={!!ficheId} onTerminer={terminer} note={noteStatut}/></div>
  </div>
  <FenetreLegende L={legendes} Dictee={BoutonDictee}/>
  </LegendesCtx.Provider>);
}

// Rapports des fiches : « Rapport client demandé ? » = Oui à l'entrée (demandes), rapport déjà enregistré (cases « rapport_… » du moteur, de la pompe… et « rapportch_… » de la cheminée ;
// on écarte « rapport_client » et « rapport_reduction », cases ordinaires de la fiche) et rapport marqué « terminé » (cases « …termine » / « …termine_le »). Lève une erreur si la lecture échoue.
async function lireFichesAvecRapport(){
  const lire=async(filtre,select)=>{
    const tout=[];
    for(let debut=0;debut<50000;debut+=1000){
      const r=await fetch(SUPA_URL+"/rest/v1/fiche_valeurs?select="+select+"&"+filtre+"&order=fiche_id,champ_id&limit=1000&offset="+debut,{headers:H});
      const rows=await r.json();
      if(!r.ok||!Array.isArray(rows))throw new Error("lecture des rapports");
      tout.push(...rows);
      if(rows.length<1000)break;
    }
    return tout;
  };
  const [dem,reps,fin]=await Promise.all([lire("champ_id=eq.rapport_client&valeur=eq.Oui","fiche_id,champ_id"),lire("champ_id=like.rapport*","fiche_id,champ_id"),lire("champ_id=in.(rapport_termine,rapport_termine_le,rapportch_termine,rapportch_termine_le)","fiche_id,champ_id,valeur")]);
  const termines=new Map(); // id de la fiche -> date où le rapport a été marqué terminé ("" si inconnue)
  fin.forEach(x=>{if(/termine$/.test(x.champ_id)&&x.valeur==="Oui"&&!termines.has(x.fiche_id))termines.set(x.fiche_id,"");});
  fin.forEach(x=>{if(/termine_le$/.test(x.champ_id)&&termines.has(x.fiche_id))termines.set(x.fiche_id,x.valeur||"");});
  return {demandes:new Set(dem.map(x=>x.fiche_id)),enregistres:new Set(reps.filter(x=>x.champ_id!=="rapport_client"&&x.champ_id!=="rapport_reduction").map(x=>x.fiche_id)),termines};
}

function PageRapportsListe({fiches,onOpen}){
  const [q,setQ]=useState("");
  const [info,setInfo]=useState(undefined); // undefined : lecture en cours ; null : lecture impossible (on montre tout) ; sinon {demandes, enregistres, termines}
  useEffect(()=>{let vivant=true;lireFichesAvecRapport().then(r=>{if(vivant)setInfo(r);}).catch(()=>{if(vivant)setInfo(null);});return()=>{vivant=false;};},[]);
  const [toutes,setToutesEtat]=useState(()=>{try{return localStorage.getItem("pmv_rapports_toutes")==="1";}catch(e){return false;}});
  const setToutes=x=>{setToutesEtat(x);try{localStorage.setItem("pmv_rapports_toutes",x?"1":"0");}catch(e){/* mémorisation facultative */}};
  const [sous,setSousEtat]=useState(()=>{try{return localStorage.getItem("pmv_rapports_sous")==="fait"?"fait":"afaire";}catch(e){return "afaire";}});
  const setSous=x=>{setSousEtat(x);try{localStorage.setItem("pmv_rapports_sous",x);}catch(e){/* mémorisation facultative */}};
  const tousTypes=fiches.filter(f=>["Moteur","Autre","Moto-réducteur","Pompe","Ventilateur",TYPE_CHEMINEE].includes(f.type_materiel||"Moteur"));
  // état d'une fiche : « termine » (rapport marqué terminé) · « encours » (rapport commencé ou enregistré) · « demande » (demandé à l'entrée, cheminée, ou colonne « Rapport à faire » du Planning) · « aucun »
  const etatRapport=f=>!info?"":info.termines.has(f.id)?"termine":info.enregistres.has(f.id)?"encours":(info.demandes.has(f.id)||f.type_materiel===TYPE_CHEMINEE||f.statut_chantier==="Rapport_a_faire")?"demande":"aucun";
  // « À faire » = la fiche est dans la colonne « Rapport à faire » du Planning, ou c'est une cheminée de freinage (elles ont toutes un rapport, dès leur création) ; tant que le rapport n'est pas terminé.
  // Les autres fiches (même avec « Rapport client demandé » = Oui ou un rapport commencé) n'y viennent qu'en arrivant à cette étape ; le bouton « Afficher aussi les fiches sans rapport » les montre.
  const aFaire=tousTypes.filter(f=>etatRapport(f)!=="termine"&&(f.type_materiel===TYPE_CHEMINEE||f.statut_chantier==="Rapport_a_faire"));
  const faits=tousTypes.filter(f=>etatRapport(f)==="termine");
  const sansRapport=info?tousTypes.length-aFaire.length-faits.length:0;
  const liste=info===undefined?[]:info===null?(sous==="fait"?[]:tousTypes):sous==="fait"?faits:toutes?tousTypes.filter(f=>etatRapport(f)!=="termine"):aFaire;
  const filtrees=liste.filter(f=>{
    const qq=q.toLowerCase();
    return !qq||(f.de||"").toLowerCase().includes(qq)||(f.client||"").toLowerCase().includes(qq)||(f.materiel||"").toLowerCase().includes(qq);
  });
  const parClient={};filtrees.forEach(f=>{const c=f.client||"Sans client";if(!parClient[c])parClient[c]=[];parClient[c].push(f);});
  const clientList=Object.keys(parClient).sort();
  const quand=iso=>/^\d{4}-\d{2}-\d{2}$/.test(iso||"")?new Date(iso+"T00:00:00").toLocaleDateString("fr-FR"):"";
  const pastille=actif=>({padding:"9px 18px",minHeight:44,borderRadius:22,border:"1.5px solid "+(actif?"#1B4F8A":"#D1D5DB"),background:actif?"#1B4F8A":"#fff",color:actif?"#fff":"#374151",fontSize:14,fontWeight:700,cursor:"pointer"});
  return(<div style={{maxWidth:"var(--lp,900px)",margin:"0 auto",padding:"20px 16px"}}>
    <h1 style={{fontSize:22,fontWeight:800,margin:"0 0 4px"}}>📧 Rapports client</h1>
    <p style={{fontSize:13,color:"#6B7280",margin:"0 0 14px"}}>{info===undefined?"Chargement…":info===null?"Le tri des rapports n'a pas pu être fait (connexion ?) : toutes les fiches sont affichées.":sous==="fait"?"Rapports enregistrés et terminés. Touchez-en un pour le revoir, l'exporter ou le rouvrir.":"Fiches dans la colonne « Rapport à faire » du Planning, et cheminées de freinage. Touchez une fiche pour créer ou modifier son rapport ; marquez-le terminé quand il est fini."}</p>
    <div role="tablist" style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:14}}>
      <button type="button" role="tab" aria-selected={sous==="afaire"} onClick={()=>setSous("afaire")} style={pastille(sous==="afaire")}>📝 À faire{info?" ("+aFaire.length+")":""}</button>
      <button type="button" role="tab" aria-selected={sous==="fait"} onClick={()=>setSous("fait")} style={pastille(sous==="fait")}>✅ Déjà fait{info?" ("+faits.length+")":""}</button>
    </div>
    <div style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",padding:"12px 16px",marginBottom:16}}>
      <input value={q} onChange={e=>setQ(e.target.value)} placeholder="🔍 Client, N° DE, lieu..." style={S.inp}/>
    </div>
    {info&&sous==="afaire"&&(sansRapport>0||toutes)&&<div style={{display:"flex",marginBottom:12}}><button type="button" onClick={()=>setToutes(!toutes)} aria-pressed={toutes} style={{padding:"8px 16px",minHeight:44,borderRadius:22,border:"1.5px solid #6B7280",background:toutes?"#6B7280":"#fff",color:toutes?"#fff":"#4B5563",fontSize:13,fontWeight:700,cursor:"pointer"}}>{toutes?"🙈 Masquer les fiches sans rapport":"👁 Afficher aussi les fiches sans rapport ("+sansRapport+")"}</button></div>}
    {info!==undefined&&clientList.length===0&&<div style={{textAlign:"center",padding:40,color:"#9CA3AF",background:"#fff",borderRadius:10,border:"1px solid #E2E6EA"}}>{sous==="fait"?"Aucun rapport terminé pour le moment.":info&&!toutes?"Aucun rapport à faire pour le moment. Une fiche arrive ici quand elle est dans la colonne « Rapport à faire » du Planning ; une cheminée de freinage y est dès sa création.":"Aucune fiche."}</div>}
    <div className="grille-large">
    {clientList.map(c=>(
      <div key={c} style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",marginBottom:8,padding:"12px 16px"}}>
        <p style={{fontWeight:700,fontSize:14,margin:"0 0 8px"}}>{c}</p>
        {parClient[c].map(f=>{const st=statutInfo(f.statut_chantier);const er=etatRapport(f);return(
          <div key={f.id} onClick={()=>onOpen(f)} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap",padding:"8px 10px",borderRadius:6,cursor:"pointer",background:"#F8F9FA",marginBottom:6}}>
            <span style={{fontSize:13,minWidth:0,overflowWrap:"anywhere"}}>{f.de} · {f.materiel||"—"}</span>
            <span style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
              {er==="termine"&&<span style={{fontSize:11,fontWeight:600,padding:"2px 8px",borderRadius:20,background:"#E9F6EC",color:"#1B6B2E"}}>✅ Terminé{quand(info.termines.get(f.id))?" le "+quand(info.termines.get(f.id)):""}</span>}
              {er==="encours"&&<span style={{fontSize:11,fontWeight:600,padding:"2px 8px",borderRadius:20,background:"#FFF3DC",color:"#8A4B00"}}>✏️ Rapport en cours</span>}
              {er==="demande"&&<span style={{fontSize:11,fontWeight:600,padding:"2px 8px",borderRadius:20,background:"#EEF4FF",color:"#1B4F8A"}}>📧 Rapport à faire</span>}
              {er==="aucun"&&<span style={{fontSize:11,fontWeight:600,padding:"2px 8px",borderRadius:20,background:"#F3F4F6",color:"#6B7280"}}>sans rapport</span>}
              <span style={{fontSize:11,fontWeight:600,padding:"2px 8px",borderRadius:20,background:st.bg,color:st.color}}>{st.label}</span>
            </span>
          </div>
        );})}
      </div>
    ))}
    </div>
  </div>);
}

// "Autre matériel" : fiche du moteur + un champ "Type de matériel" saisi à la main, juste avant "Matériel / Identification lieux"
const CHAMPS_AUTRE=(()=>{
  const E=CHAMPS["Entrée"].slice();
  const i=E.findIndex(c=>c.id==="materiel_lieu");
  E.splice(i<0?E.length:i,0,{id:"type_materiel_libre",label:"Type de matériel",type:"text",required:true,note:"à saisir : ventilateur, treuil, compresseur…"});
  return {...CHAMPS,"Entrée":E};
})();
// ═══════════════════════════════════════════════════
// FICHE VENTILATEUR
// ═══════════════════════════════════════════════════
// Un ventilateur arrive soit seul, soit avec son moteur. L'étape « Entrée » fixe le type, ce qui est reçu et l'entraînement ;
// la suite de la fiche s'adapte : pas d'étapes moteur si on ne reçoit que le ventilateur, ni si le moteur est neuf.
// Un moteur reçu seul se traite avec la fiche Moteur. Le rapport client n'existe pas encore pour le ventilateur.
const TYPES_VENTILATEUR=["Centrifuge (turbine / roue à aubes)","Hélicoïde","Hélico-centrifuge","Tangentiel","Moto-turbine","VMC","Soufflante","Surpresseur","Autre"];
const TYPES_VENT_A_TURBINE=["Centrifuge (turbine / roue à aubes)","Hélico-centrifuge","Moto-turbine","VMC","Soufflante","Surpresseur","Autre"];
const MARQUES_VENTILATEUR=["Soler & Palau","Nicotra Gebhardt","Ziehl-Abegg","ebm-papst","Helios","Systemair","France Air","Aldes","Unelvent","Autre"];
const MATIERES_VENTILATEUR=["Acier","Acier galvanisé","Inox","Aluminium","Fonte","Plastique (PP)","Composite / fibre","Autre"];
const ENTRAINEMENTS_VENTILATEUR=["Direct (roue sur l'arbre du moteur)","Poulies et courroies","Accouplement","Moteur intégré au ventilateur","Autre"];
const SENS_ROTATION_VENTILATEUR=["Horaire (vu côté moteur)","Anti-horaire (vu côté moteur)","Horaire (vu côté aspiration)","Anti-horaire (vu côté aspiration)","Réversible","Non repéré"];
const ETATS_ROUE_VENTILATEUR=["RAS","Encrassée","Corrodée","Usée / érodée","Voilée / déformée","Pale(s) cassée(s)","HS"];
const ETATS_ROUE_A_CHANGER=["Corrodée","Usée / érodée","Voilée / déformée","Pale(s) cassée(s)","HS"];
const PROFILS_COURROIE=["SPZ","SPA","SPB","SPC","XPZ","XPA","Z","A","B","C","Poly-V","Crantée","Autre"];
// Le type choisi décide des champs de description proposés (« Autre » : les dimensions de turbine, les plus courantes)
const typeVent=v=>{const t=String(v.type_ventilateur||"");return t.startsWith("Autre")?"Autre":t;};
const siVentTurbine=v=>TYPES_VENT_A_TURBINE.includes(typeVent(v));
const siVentHelice=v=>typeVent(v)==="Hélicoïde";
const siVentTangentiel=v=>typeVent(v)==="Tangentiel";
const siVentEnsemble=v=>v.recu_ventilateur!=="Ventilateur seul";
const siVentNeuf=v=>v.ventilateur_neuf==="Oui";
const siVentAncien=v=>v.ventilateur_neuf!=="Oui";
const siVentPaliers=v=>siVentAncien(v)&&v.paliers_propres==="Oui";
const siVentPoulies=v=>siVentAncien(v)&&String(v.entrainement||"").startsWith("Poulies");
const siVentAccouplement=v=>siVentAncien(v)&&String(v.entrainement||"").startsWith("Accouplement");
const siVentEssaiAvant=v=>v.essai_vide_avant_v==="Oui";
const CHAMPS_IDENTITE_VENTILATEUR=["type_ventilateur","recu_ventilateur","entrainement","marque_ventilateur","type_ventilateur_plaque","numero_serie_ventilateur","vitesse_ventilateur","puissance_ventilateur","puissance_ventilateur__unite","debit_ventilateur","pression_ventilateur","sens_rotation","orientation_refoulement","turbine_diametre","turbine_hauteur","turbine_arbre","turbine_matiere","nb_aubes","type_aubes","nb_pales","longueur_pale","helice_diametre","pas_pales","helice_alesage","helice_matiere","rotor_longueur","rotor_diametre","rotor_pales","rotor_matiere","rotor_arbre","grille","grille_diametre","entraxe_fixation","montage_ventilateur","caisson","caisson_longueur","caisson_largeur","caisson_hauteur"];

function etapesVentilateurPour(v){
  const seul=v&&v.recu_ventilateur==="Ventilateur seul";
  const moteurNeuf=v&&v.moteur_neuf_debut==="Oui";
  const e=["Entrée","Description du ventilateur"];
  if(!seul){e.push("Infos électriques");if(!moteurNeuf)e.push("Rotation avant démontage moteur");}
  e.push("Rotation avant démontage ventilateur");
  if(!seul&&!moteurNeuf)e.push("Matériel au démontage moteur");
  e.push("Ventilateur au démontage","Essais après remontage",ETAPE_QUALITE);
  return e;
}

const CHAMPS_VENTILATEUR={
  "Entrée":[
    {id:"date_entree",label:"Date d'entrée",type:"date",required:true,groupe:"entree_de"},
    {id:"client",label:"Client",type:"client",required:true},
    {id:"depose_nos_soins",label:"Déposé par nos soins",type:"oui_non",required:true,groupe:"depose_pair"},
    {id:"depose_technicien",label:"Par qui",type:"technicien",required:true,groupe:"depose_pair",condition:{champ:"depose_nos_soins",valeur:"Oui"}},
    {id:"enleve_nos_soins",label:"Enlevé par nos soins",type:"oui_non",required:true,groupe:"enleve_pair"},
    {id:"enleve_technicien",label:"Par qui",type:"technicien",required:true,groupe:"enleve_pair",condition:{champ:"enleve_nos_soins",valeur:"Oui"}},
    {id:"de",label:"N° DE",type:"text",required:true,groupe:"entree_de"},
    ...champsDelai(),
    {id:"contact",label:"Contact (carnet d'adresses)",type:"contact",required:true,remplit:{telephone:"telephone",mail:"mail"}},
    {id:"mail",label:"Mail du client",type:"text",required:true,groupe:"mail_tel"},
    {id:"telephone",label:"Téléphone",type:"text",required:true,groupe:"mail_tel"},
    {id:"materiel_lieu",label:"Matériel / Identification lieux",type:"text",required:true},
    {id:"type_ventilateur",label:"Type de ventilateur",type:"select",options:TYPES_VENTILATEUR,required:true,autreTexte:true,note:"décide des champs de la description"},
    {id:"recu_ventilateur",label:"Ce qui est reçu",type:"choix",options:["Moteur + ventilateur","Ventilateur seul"],required:true,note:"un moteur reçu seul se traite avec la fiche Moteur"},
    {id:"entrainement",label:"Entraînement",type:"select",options:ENTRAINEMENTS_VENTILATEUR,required:true,autreTexte:true},
    {id:"sur_variateur",label:"Moteur sur variateur",type:"oui_non",required:true,condition:siVentEnsemble},
    {id:"marque_moteur",label:"Marque moteur",type:"select",options:MARQUES_MOTEUR,required:true,autreTexte:true,condition:siVentEnsemble},
    {id:"puissance",label:"Puissance moteur",type:"text",required:true,unite:"kW",unitesChoix:UNITES_PUISSANCE,groupe:"puiss_vit",condition:siVentEnsemble},
    {id:"vitesse",label:"Vitesse moteur",type:"select",options:["1000","1500","3000","Autre"],required:true,unite:"tr/mn",autreTexte:true,groupe:"puiss_vit",condition:siVentEnsemble},
    {id:"type_moteur",label:"Type moteur",type:"text",required:true,groupe:"type_serie_moteur",condition:siVentEnsemble},
    {id:"numero_serie",label:"Numéro de série moteur",type:"text",required:true,groupe:"type_serie_moteur",condition:siVentEnsemble},
    {id:"fixation",label:"Fixation moteur",type:"select",options:["B3 (pattes)","B5 (bride)","B14","Spécial"],required:true,autreTexte:true,condition:siVentEnsemble},
    {id:"tension",label:"Tension",type:"select",options:["230/400","400/690","Autre"],required:true,unite:"V",autreTexte:true,condition:siVentEnsemble},
    {id:"devis_necessaire",label:"Devis / bon de commande nécessaire avant remontage ?",type:"oui_non",required:true},
    {id:"rapport_client",label:"Rapport client demandé ?",type:"oui_non",required:true},
    {id:"tech_entree",label:"Technicien",type:"technicien",required:true},
    {id:"demande_client",label:"Demande client",type:"text",required:true,dictee:true},
  ],
  "Description du ventilateur":[
    {id:"marque_ventilateur",label:"Marque du ventilateur",type:"select",options:MARQUES_VENTILATEUR,required:false,autreTexte:true},
    {id:"type_ventilateur_plaque",label:"Plaque — type / modèle",type:"text",required:false,groupe:"vent_plaque_1"},
    {id:"numero_serie_ventilateur",label:"Plaque — numéro de série",type:"text",required:false,groupe:"vent_plaque_1"},
    {id:"vitesse_ventilateur",label:"Plaque — vitesse",type:"text",unite:"tr/mn",required:false,groupe:"vent_plaque_2"},
    {id:"puissance_ventilateur",label:"Plaque — puissance",type:"text",unite:"kW",unitesChoix:UNITES_PUISSANCE,required:false,groupe:"vent_plaque_2"},
    {id:"debit_ventilateur",label:"Plaque — débit",type:"text",unite:"m³/h",required:false,groupe:"vent_plaque_3"},
    {id:"pression_ventilateur",label:"Plaque — pression",type:"text",unite:"Pa",required:false,groupe:"vent_plaque_3"},
    {id:"sens_rotation",label:"Sens de rotation",type:"select",options:SENS_ROTATION_VENTILATEUR,required:true,autreTexte:true},
    {id:"orientation_refoulement",label:"Orientation de la sortie / du refoulement",type:"text",required:false,note:"ex : RD 90, LG 180, vers le haut",condition:siVentTurbine},
    // turbine / roue à aubes (centrifuge, hélico-centrifuge, moto-turbine, VMC, soufflante, surpresseur, autre)
    {id:"turbine_diametre",label:"Turbine — diamètre",type:"number",unite:"mm",required:false,groupe:"turb_dim1",condition:siVentTurbine},
    {id:"turbine_hauteur",label:"Turbine — hauteur",type:"number",unite:"mm",required:false,groupe:"turb_dim1",condition:siVentTurbine},
    {id:"turbine_arbre",label:"Turbine — taille d'arbre (alésage)",type:"number",unite:"mm",required:false,groupe:"turb_dim2",condition:siVentTurbine},
    {id:"turbine_matiere",label:"Turbine — matière",type:"select",options:MATIERES_VENTILATEUR,required:false,autreTexte:true,groupe:"turb_dim2",condition:siVentTurbine},
    {id:"nb_aubes",label:"Turbine — nombre d'aubes",type:"number",required:false,groupe:"turb_dim3",condition:siVentTurbine},
    {id:"type_aubes",label:"Turbine — forme des aubes",type:"select",options:["Courbées vers l'avant","Inclinées vers l'arrière","Radiales","Profil aile","Autre"],required:false,autreTexte:true,groupe:"turb_dim3",condition:siVentTurbine},
    // hélice (hélicoïde)
    {id:"nb_pales",label:"Hélice — nombre de pales",type:"number",required:false,groupe:"hel_dim1",condition:siVentHelice},
    {id:"longueur_pale",label:"Hélice — longueur des pales",type:"number",unite:"mm",required:false,groupe:"hel_dim1",condition:siVentHelice},
    {id:"helice_diametre",label:"Hélice — diamètre hors tout",type:"number",unite:"mm",required:false,groupe:"hel_dim2",condition:siVentHelice},
    {id:"pas_pales",label:"Hélice — pas / inclinaison des pales",type:"text",unite:"°",required:false,groupe:"hel_dim2",condition:siVentHelice},
    {id:"helice_alesage",label:"Hélice — alésage du moyeu",type:"number",unite:"mm",required:false,groupe:"hel_dim3",condition:siVentHelice},
    {id:"helice_matiere",label:"Hélice — matière",type:"select",options:MATIERES_VENTILATEUR,required:false,autreTexte:true,groupe:"hel_dim3",condition:siVentHelice},
    // tangentiel
    {id:"rotor_longueur",label:"Rotor — longueur",type:"number",unite:"mm",required:false,groupe:"rot_dim1",condition:siVentTangentiel},
    {id:"rotor_diametre",label:"Rotor — diamètre",type:"number",unite:"mm",required:false,groupe:"rot_dim1",condition:siVentTangentiel},
    {id:"rotor_pales",label:"Rotor — nombre de pales",type:"number",required:false,groupe:"rot_dim2",condition:siVentTangentiel},
    {id:"rotor_matiere",label:"Rotor — matière",type:"select",options:MATIERES_VENTILATEUR,required:false,autreTexte:true,groupe:"rot_dim2",condition:siVentTangentiel},
    {id:"rotor_arbre",label:"Rotor — taille d'axe / d'arbre",type:"number",unite:"mm",required:false,condition:siVentTangentiel},
    // fixation, protection, caisson
    {id:"grille",label:"Grille de protection",type:"oui_non",required:false,groupe:"vent_grille"},
    {id:"grille_diametre",label:"Diamètre de la grille",type:"number",unite:"mm",required:false,groupe:"vent_grille",condition:{champ:"grille",valeur:"Oui"}},
    {id:"entraxe_fixation",label:"Entraxe de fixation",type:"text",unite:"mm",required:false,note:"ex : 4 trous, 200 × 200"},
    {id:"montage_ventilateur",label:"Montage",type:"select",options:["Sur pattes / châssis","Sur bride / virole","Suspendu","Sur silentblocs","Sur plaque avec le moteur","Autre"],required:false,autreTexte:true},
    {id:"caisson",label:"Dans un caisson",type:"oui_non",required:true},
    {id:"caisson_longueur",label:"Caisson — longueur",type:"number",unite:"mm",required:false,groupe:"caisson_dim",condition:{champ:"caisson",valeur:"Oui"}},
    {id:"caisson_largeur",label:"Caisson — largeur",type:"number",unite:"mm",required:false,groupe:"caisson_dim",condition:{champ:"caisson",valeur:"Oui"}},
    {id:"caisson_hauteur",label:"Caisson — hauteur",type:"number",unite:"mm",required:false,groupe:"caisson_dim",condition:{champ:"caisson",valeur:"Oui"}},
    {id:"description_libre",label:"Autres caractéristiques / particularités",type:"text",required:false,dictee:true},
  ],
  // moteur : on reprend les étapes de la fiche Pompe (mêmes champs, mêmes mesures) ; « moteur neuf » dès les infos électriques
  "Infos électriques":[CHAMP_MOTEUR_NEUF_DEBUT,...CHAMPS_POMPE["Infos électriques"].map(masquerSiMoteurNeufDebut)],
  "Rotation avant démontage moteur":CHAMPS_POMPE["Rotation avant démontage moteur"],
  "Rotation avant démontage ventilateur":[
    {id:"essai_vide_avant_v",label:"Essai en marche possible",type:"select",options:["Oui","Non"],required:true},
    {id:"essai_vide_avant_v_pourquoi",label:"Pourquoi essai en marche impossible",type:"text",required:true,dictee:true,condition:{champ:"essai_vide_avant_v",valeur:"Non"}},
    {id:"sens_constate_avant",label:"Sens de rotation constaté",type:"select",options:["Correct","Inversé","Non vérifiable"],required:true,condition:siVentEssaiAvant},
    {id:"bruit_avant_v",label:"Bruit constaté",type:"select",options:["RAS","Roulements","Frottement","Balourd / vibrations","Courroies","Sifflement","Autre"],required:true,autreTexte:true,condition:siVentEssaiAvant},
    {id:"int_p1_avant_v",label:"Intensité Phase 1",type:"mesure",unite:"A",required:false,groupe:"int_avant_v",condition:v=>siVentEnsemble(v)&&siVentEssaiAvant(v)},
    {id:"int_p2_avant_v",label:"Intensité Phase 2",type:"mesure",unite:"A",required:false,groupe:"int_avant_v",condition:v=>siVentEnsemble(v)&&siVentEssaiAvant(v)},
    {id:"int_p3_avant_v",label:"Intensité Phase 3",type:"mesure",unite:"A",required:false,groupe:"int_avant_v",condition:v=>siVentEnsemble(v)&&siVentEssaiAvant(v)},
    {id:"vib_v_av_mms_avant",label:"Vibration palier côté entraînement — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_v_avant",condition:siVentEssaiAvant},
    {id:"vib_v_av_ge_avant",label:"Vibration palier côté entraînement — GE",type:"mesure",unite:"GE",required:false,groupe:"vib_v_avant",condition:siVentEssaiAvant},
    {id:"vib_v_ar_mms_avant",label:"Vibration palier côté opposé — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_v_arriere",condition:siVentEssaiAvant},
    {id:"vib_v_ar_ge_avant",label:"Vibration palier côté opposé — GE",type:"mesure",unite:"GE",required:false,groupe:"vib_v_arriere",condition:siVentEssaiAvant},
    {id:"balourd_constate",label:"Balourd constaté",type:"select",options:["Non","Léger","Important"],required:true,condition:siVentEssaiAvant},
    {id:"debit_avant_v",label:"Débit mesuré",type:"mesure",unite:"m³/h",required:false,condition:siVentEssaiAvant},
    {id:"tech_mesure_avant_v",label:"Qui a mesuré",type:"technicien",required:true},
  ],
  "Matériel au démontage moteur":CHAMPS_POMPE["Matériel au démontage moteur"].filter(c=>c.id!=="essais_moteur_seul").map(c=>
    c.id==="ventilateur_present"?{...c,label:"Ventilateur de refroidissement du moteur — présence"}
    :c.id==="etat_ventilateur"?{...c,label:"État ventilateur de refroidissement"}
    :c.id==="taille_ventilateur"?{...c,label:"Taille ventilateur de refroidissement"}:c),
  "Ventilateur au démontage":[
    {id:"ventilateur_neuf",label:"Ventilateur neuf",type:"choix",options:CHOIX_OUI_NON_NS,required:true,note:"« Oui » = ventilateur changé, rien à démonter"},
    // roue / hélice / rotor
    {id:"etat_roue",label:"État de la roue / hélice / rotor",type:"select",options:ETATS_ROUE_VENTILATEUR,required:true,condition:siVentAncien},
    {id:"nettoyage_roue",label:"Nettoyage fait",type:"oui_non",required:true,groupe:"roue_actions",condition:siVentAncien},
    {id:"equilibrage_necessaire",label:"Équilibrage nécessaire",type:"oui_non",required:true,groupe:"roue_actions",condition:siVentAncien},
    {id:"roue_remplacement",label:"Roue / hélice à remplacer",type:"oui_non",required:true,groupe:"roue_rempl",condition:siVentAncien},
    {id:"roue_ref_neuve",label:"Référence / dimensions de la roue de remplacement",type:"text",required:false,groupe:"roue_rempl",condition:v=>siVentAncien(v)&&v.roue_remplacement==="Oui"},
    {id:"jeu_helice",label:"Jeu hélice / virole",type:"number",unite:"mm",required:false,condition:v=>siVentAncien(v)&&siVentHelice(v)},
    // arbre et fixation de la roue
    {id:"fixation_roue",label:"Fixation de la roue sur l'arbre",type:"select",options:["Clavette","Cône / frette","Vis de pression","Bague de serrage","Autre"],required:false,autreTexte:true,condition:siVentAncien},
    {id:"etat_arbre_v",label:"État visuel de l'arbre",type:"select",options:["OK","Marqué","Faussé","HS"],required:true,groupe:"arbre_v",condition:siVentAncien},
    {id:"mesure_arbre_v",label:"Mesure de l'arbre (portée)",type:"number",unite:"mm",required:false,groupe:"arbre_v",condition:siVentAncien},
    {id:"etat_clavette",label:"Clavette",type:"select",options:["RAS","Usée","HS","Absente"],required:false,condition:siVentAncien},
    // paliers propres au ventilateur
    {id:"paliers_propres",label:"Ventilateur avec ses propres paliers",type:"oui_non",required:true,condition:siVentAncien},
    {id:"type_roulement_av_v",label:"Type roulement côté entraînement",type:"roulement",required:true,condition:siVentPaliers},
    {id:"etat_roulement_av_v",label:"État roulement côté entraînement",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"roulement_av_v_pair",condition:siVentPaliers},{id:"roulement_av_v_change",label:"Roulement côté entraînement changé",type:"oui_non",required:false,groupe:"roulement_av_v_pair",condition:siVentPaliers},
    {id:"joint_av_v",label:"Joints côté entraînement",type:"joints",required:false,groupe:"joint_av_v",condition:siVentPaliers},
    {id:"type_roulement_ar_v",label:"Type roulement côté opposé",type:"roulement",required:true,condition:siVentPaliers},
    {id:"etat_roulement_ar_v",label:"État roulement côté opposé",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"roulement_ar_v_pair",condition:siVentPaliers},{id:"roulement_ar_v_change",label:"Roulement côté opposé changé",type:"oui_non",required:false,groupe:"roulement_ar_v_pair",condition:siVentPaliers},
    {id:"joint_ar_v",label:"Joints côté opposé",type:"joints",required:false,groupe:"joint_ar_v",condition:siVentPaliers},
    // transmission : poulies et courroies
    {id:"diam_poulie_moteur",label:"Poulie moteur — diamètre",type:"number",unite:"mm",required:false,groupe:"poulie_m",condition:siVentPoulies},
    {id:"etat_poulie_moteur",label:"Poulie moteur — état",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"poulie_m",condition:siVentPoulies},
    {id:"diam_poulie_vent",label:"Poulie ventilateur — diamètre",type:"number",unite:"mm",required:false,groupe:"poulie_v",condition:siVentPoulies},
    {id:"etat_poulie_vent",label:"Poulie ventilateur — état",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"poulie_v",condition:siVentPoulies},
    {id:"profil_courroie",label:"Courroies — profil",type:"select",options:PROFILS_COURROIE,required:false,autreTexte:true,groupe:"courroie_a",condition:siVentPoulies},
    {id:"nb_courroies",label:"Courroies — nombre",type:"number",required:false,groupe:"courroie_a",condition:siVentPoulies},
    {id:"etat_courroies",label:"Courroies — état",type:"select",options:["RAS","Usées","Fissurées","HS"],required:true,groupe:"courroie_b",condition:siVentPoulies},
    {id:"courroies_changees",label:"Courroies changées",type:"oui_non",required:false,groupe:"courroie_b",condition:siVentPoulies},
    {id:"entraxe_poulies",label:"Entraxe des poulies",type:"number",unite:"mm",required:false,condition:siVentPoulies},
    // transmission : accouplement
    {id:"type_accouplement",label:"Accouplement — type",type:"text",required:false,groupe:"accoup",condition:siVentAccouplement},
    {id:"etat_accouplement",label:"Accouplement — état",type:"select",options:["RAS","Usé","HS","Cassé"],required:true,groupe:"accoup",condition:siVentAccouplement},
    {id:"accouplement_change",label:"Élastique / accouplement changé",type:"oui_non",required:false,condition:siVentAccouplement},
    // carter, silentblocs, grille, caisson
    {id:"etat_carter",label:"État du carter / de la volute",type:"select",options:["RAS","Encrassé","Corrodé","Déformé","Fissuré","HS"],required:true,condition:siVentAncien},
    {id:"etat_silentblocs",label:"Silentblocs / amortisseurs — état",type:"select",options:["RAS","Durcis","Écrasés","HS","Absents"],required:false,groupe:"silentblocs",condition:siVentAncien},
    {id:"silentblocs_changes",label:"Silentblocs changés",type:"oui_non",required:false,groupe:"silentblocs",condition:siVentAncien},
    {id:"etat_grille",label:"État de la grille",type:"select",options:["RAS","Abîmée","HS"],required:false,condition:v=>siVentAncien(v)&&v.grille==="Oui"},
    {id:"etat_caisson",label:"État du caisson",type:"select",options:["RAS","Corrodé","Déformé","HS"],required:false,condition:v=>siVentAncien(v)&&v.caisson==="Oui"},
    {id:"autres_pieces_v",label:"Autres pièces à changer",type:"text",required:false,dictee:true,condition:siVentAncien},
    {id:"peinture_v",label:"Peinture / traitement à faire",type:"oui_non",required:true,condition:siVentAncien},
    {id:"tech_demontage_v",label:"Qui a démonté le ventilateur",type:"technicien",required:true,condition:siVentAncien},
    // ventilateur neuf
    {id:"marque_ventilateur_neuf",label:"Marque du ventilateur",type:"select",options:MARQUES_VENTILATEUR,required:false,autreTexte:true,condition:siVentNeuf,groupe:"vneuf_marque"},
    {id:"modele_ventilateur_neuf",label:"Modèle / référence",type:"text",required:false,condition:siVentNeuf,groupe:"vneuf_marque"},
    {id:"numero_serie_ventilateur_neuf",label:"N° de série",type:"text",required:false,condition:siVentNeuf,groupe:"vneuf_serie"},
    {id:"dimensions_ventilateur_neuf",label:"Dimensions / caractéristiques",type:"text",required:false,condition:siVentNeuf,groupe:"vneuf_serie"},
    {id:"travaux_conseille",label:"Travaux conseillé/à effectuer",type:"text",required:true,dictee:true},
  ],
  [ETAPE_SUIVI_DEVIS]:CHAMPS_SUIVI_DEVIS,
  "Essais après remontage":[
    {id:"tech_remontage",label:"Qui a remonté",type:"technicien",required:true},
    // moteur
    {id:"essai_vide_apres",label:"Essai à vide possible",type:"select",options:["Oui","Non"],required:true,condition:siVentEnsemble},
    {id:"essai_vide_apres_pourquoi",label:"Pourquoi essai à vide impossible",type:"text",required:true,dictee:true,condition:v=>siVentEnsemble(v)&&v.essai_vide_apres==="Non"},
    {id:"int_p1_apres",label:"Intensité Phase 1",type:"mesure",unite:"A",required:true,groupe:"int_apres",condition:siVentEnsemble},
    {id:"int_p2_apres",label:"Intensité Phase 2",type:"mesure",unite:"A",required:true,groupe:"int_apres",condition:siVentEnsemble},
    {id:"int_p3_apres",label:"Intensité Phase 3",type:"mesure",unite:"A",required:true,groupe:"int_apres",condition:siVentEnsemble},
    {id:"int_560_p1_apres",label:"Intensité 560V — Ph.1",type:"mesure",unite:"A",required:false,groupe:"int560_apres",condition:siVentEnsemble},
    {id:"int_560_p2_apres",label:"Intensité 560V — Ph.2",type:"mesure",unite:"A",required:false,groupe:"int560_apres",condition:siVentEnsemble},
    {id:"int_560_p3_apres",label:"Intensité 560V — Ph.3",type:"mesure",unite:"A",required:false,groupe:"int560_apres",condition:siVentEnsemble},
    {id:"vib_av_mms_apres",label:"Vibration moteur avant — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_av_apres",condition:siVentEnsemble},
    {id:"vib_av_ge_apres",label:"Vibration moteur avant — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_av_apres",condition:siVentEnsemble},
    {id:"vib_ar_mms_apres",label:"Vibration moteur arrière — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_ar_apres",condition:siVentEnsemble},
    {id:"vib_ar_ge_apres",label:"Vibration moteur arrière — GE",type:"mesure",unite:"GE",required:true,groupe:"vib_ar_apres",condition:siVentEnsemble},
    {id:"skf_av_rem",label:"Screen SKF avant remontage",type:"photo_skf",categorie:"Screen SKF avant au remontage",required:false,condition:siVentEnsemble},{id:"skf_ar_rem",label:"Screen SKF arrière remontage",type:"photo_skf",categorie:"Screen SKF arrière au remontage",required:false,condition:siVentEnsemble},
    {id:"resserage_plaque",label:"Resserrage plaque à bornes",type:"text",required:false,dictee:true,condition:siVentEnsemble},
    // ventilateur
    {id:"sens_rotation_apres",label:"Sens de rotation après remontage",type:"select",options:["Correct","Inversé — à corriger"],required:true},
    {id:"bruit_apres_v",label:"Bruit après remontage",type:"select",options:["RAS","Léger bruit","Bruit anormal"],required:true},
    {id:"vib_v_av_mms_apres",label:"Vibration palier côté entraînement — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_v_av_apres"},
    {id:"vib_v_av_ge_apres",label:"Vibration palier côté entraînement — GE",type:"mesure",unite:"GE",required:false,groupe:"vib_v_av_apres"},
    {id:"vib_v_ar_mms_apres",label:"Vibration palier côté opposé — mm/s",type:"mesure",unite:"mm/s",required:true,groupe:"vib_v_ar_apres"},
    {id:"vib_v_ar_ge_apres",label:"Vibration palier côté opposé — GE",type:"mesure",unite:"GE",required:false,groupe:"vib_v_ar_apres"},
    {id:"equilibrage_realise",label:"Équilibrage réalisé",type:"oui_non",required:false},
    {id:"debit_apres_v",label:"Débit mesuré",type:"mesure",unite:"m³/h",required:false},
    {id:"tech_essai",label:"Qui a essayé",type:"technicien",required:true},
    {id:"travaux_effectue",label:"Travaux effectué",type:"text",required:true,dictee:true},
  ],
  [ETAPE_QUALITE]:champsQualite("Ventilateur"),
};

// Champs et étapes d'une fiche selon son type (utilisé par la fiche, l'aperçu, le PDF et les exports ZIP)
// Valeurs préremplies à la création d'une fiche : champ « defaut » (ex. marque Siemens du moteur de cheminée). Une fiche déjà créée n'est jamais modifiée.
function valeursParDefaut(type){
  const out={};const cs=champsPourType(type)||{};
  Object.keys(cs).forEach(e=>(cs[e]||[]).forEach(c=>{if(c.defaut!==undefined)out[c.id]=c.defaut;}));
  return out;
}
function champsPourTypeBase(type){
  const map=type===TYPE_CHEMINEE?CHAMPS_CHEMINEE:type==="Pompe"?CHAMPS_POMPE:type==="Moto-réducteur"?CHAMPS_REDUCTEUR:type==="Ventilateur"?CHAMPS_VENTILATEUR:type==="Autre"?CHAMPS_AUTRE:CHAMPS;
  return champsAvecDemandes(map,cleAtelier(type)); // observations, photos obligatoires, date de fin… (demandesFiche.js)
}
// clé de configuration d'un type de matériel (atelier) : tout ce qui n'est pas listé suit la fiche Moteur
const cleAtelier=type=>(type===TYPE_CHEMINEE||type==="Pompe"||type==="Moto-réducteur"||type==="Ventilateur"||type==="Autre")?type:"Moteur";
declarerFichePompe(champsPourTypeBase("Pompe"));
function champsPourType(type){return appliquerConfig(champsPourTypeBase(type),cleAtelier(type));}
// champs d'UNE fiche : une pompe « sans moteur » perd tout ce qui concerne le moteur
// avec l'étape « Suivi devis et commande », les cases « en commande » / « chez Perron » y vont ; sans elle, elles restent en haut des essais après remontage
function champsPourFiche(type,v){
  let c=champsPourType(type);
  if(type==="Pompe"&&estSansMoteur(v))c=adapterSansMoteur(c);
  if(insererEtapeSuiviDevis(etapesPourType(type,v||{}),v||{},cleAtelier(type)).includes(ETAPE_SUIVI_DEVIS))c=placerCommandesDansSuivi(c,ETAPE_SUIVI_DEVIS);
  return c;
}
function etapesPourType(type,v){
  if(type===TYPE_CHEMINEE)return ETAPES_CHEMINEE;
  if(type==="Pompe"&&estSansMoteur(v))return ETAPES_POMPE.filter(e=>!ETAPES_MOTEUR.includes(e));
  return type==="Pompe"?avecEssaisMoteurSeul(ETAPES_POMPE,v):type==="Moto-réducteur"?avecEssaisMoteurSeul(ETAPES_REDUCTEUR,v):type==="Ventilateur"?etapesVentilateurPour(v):etapesMoteurPour(v);
}
// listes d'étapes possibles selon les réponses (moteur neuf, ventilateur seul…) : la Maintenance s'en sert pour avertir qu'une étape d'arrivée n'apparaît pas toujours
function variantesEtapesPourType(type){
  const vs=type==="Ventilateur"?[{},{recu_ventilateur:"Ventilateur seul"},{moteur_neuf_debut:"Oui"}]
    :(type==="Moteur"||type==="Autre")?[{},{moteur_neuf_debut:"Oui"},{moteur_neuf_debut:"Oui",essais_moteur_neuf:"Oui"},{essai_vide_avant:"Non",moteur_neuf:"Non"}]
    :type==="Pompe"?[{},{essais_moteur_seul:"Oui"},{sans_moteur:"Oui"}]
    :type==="Moto-réducteur"?[{},{essais_moteur_seul:"Oui"}]
    :[{}];
  return vs.map(v=>etapesPourType(type,v));
}
// Écrit les valeurs d'une fiche sans jamais supprimer avant d'avoir écrit : mise à jour par lots (db.upsert lève une erreur si la base refuse), puis suppression des valeurs
// enregistrées qui ne sont plus dans la fiche (champ vidé ou disparu), hors clés internes « __… » (commentaires, export NAS…). Avant le 28/10/2026, la validation d'une étape
// supprimait toutes les valeurs puis les recréait sans vérifier la réponse : une coupure entre les deux laissait la fiche vide alors que l'écran annonçait « validé ».
async function ecrireValeursFiche(fid,v){
  const gardees=Object.keys(v).filter(k=>!k.startsWith("__")&&v[k]!==undefined&&v[k]!=="");
  const rows=gardees.map(k=>({fiche_id:fid,champ_id:k,valeur:String(v[k])}));
  for(let i=0;i<rows.length;i+=50)await db.upsert("fiche_valeurs",rows.slice(i,i+50),"fiche_id,champ_id");
  // nettoyage : ne bloque jamais la validation (au pire, une valeur périmée reste jusqu'à la prochaine validation)
  const exist=await db.get("fiche_valeurs","?fiche_id=eq."+fid+"&select=champ_id&limit=5000");
  if(!Array.isArray(exist))return;
  const aSupprimer=exist.map(x=>x.champ_id).filter(c=>c&&!c.startsWith("__")&&!gardees.includes(c));
  for(let i=0;i<aSupprimer.length;i+=40)await db.del("fiche_valeurs","?fiche_id=eq."+fid+"&champ_id=in.("+aSupprimer.slice(i,i+40).map(encodeURIComponent).join(",")+")");
}
function PageFiche({ficheInit,typeMateriel,sessionTech,techs,clients,onAddClient,categories,onRetour,onFicheUpdated,ouvrirApercu,onClearApercu,onOpenRapport,onOuvrirCommandes,seedValeurs,onSeedConsumed,onReouvrir}){
  const lecture=React.useContext(LectureCtx);
  const largeurEcran=useWidth();
  const etroit=largeurEcran<600; // téléphone : en-tête de la fiche plus compact
  const [hautApp,setHautApp]=useState(56); // hauteur réelle de la barre du haut de l'appli (52 px sous SEUIL_BARRE de large, 56 au-delà) : l'en-tête de la fiche s'épingle juste dessous
  useEffect(()=>{
    const mesurer=()=>{const e=document.getElementById("entete-app");const h=e?Math.round(e.getBoundingClientRect().height):0;if(h>0)setHautApp(h);};
    mesurer();
    window.addEventListener("resize",mesurer);
    window.addEventListener("scroll",mesurer,{passive:true}); // filet de sécurité : la barre du haut peut changer de hauteur sans redimensionnement de la fenêtre
    const e=document.getElementById("entete-app");let ro=null;
    if(e&&typeof ResizeObserver!=="undefined"){ro=new ResizeObserver(mesurer);ro.observe(e);}
    return()=>{window.removeEventListener("resize",mesurer);window.removeEventListener("scroll",mesurer);if(ro)ro.disconnect();};
  },[]);
  const isPompe=typeMateriel==="Pompe";
  function draftSiCorrespond(){const d=loadDraft();if(!d)return null;return d.ficheId===(ficheInit?.id||null)?d:null;}
  // brouillon qui existait AVANT cette ouverture (page rechargée) : le seul qui peut passer devant la base. Celui que cette ouverture écrit
  // ne contient d'abord que les valeurs de départ (date de création de la fiche) et remplaçait la date d'entrée saisie (corrigé le 21/12/2026).
  const [brouillonInitial]=useState(draftSiCorrespond);
  const [ficheId,setFicheId]=useState(ficheInit?.id||null);const [v,setV]=useState(()=>{const d=draftSiCorrespond();if(d)return d.v;return {...(!ficheInit?.id?valeursParDefaut(typeMateriel):{}),de:ficheInit?.de||"",date_entree:(ficheInit?.id&&ficheInit.created_at?String(ficheInit.created_at).slice(0,10):today()),...(!ficheInit?.id&&seedValeurs?seedValeurs:{})};});const [nomsValides,setNomsValides]=useState(()=>{const d=draftSiCorrespond();if(d){if(Array.isArray(d.nomsValides))return d.nomsValides;if(d.nomsValides===null)return null;const dv=d.v||{};const ls=insererEtapeSuiviDevis(etapesPourType(typeMateriel,dv),dv,typeMateriel||"Moteur");return(d.validees||[]).map(i=>ls[i]).filter(Boolean);}return ficheInit?.id?null:[];});const [saving,setSaving]=useState(false);const [flash,setFlash]=useState(null);const [erreur,setErreur]=useState(null);const [apercu,setApercu]=useState(false);const [photos,setPhotos]=useState([]);const [statutChantier,setStatutChantier]=useState(()=>{const d=draftSiCorrespond();return d?d.statutChantier:(ficheInit?.statut_chantier||"A_demonter");});const [commentaires,setCommentaires]=useState("");const [piecesCommande,setPiecesCommande]=useState([]);const [savingComm,setSavingComm]=useState(false);
  const champsActifs=champsPourFiche(typeMateriel,v);
  const etapesActives=insererEtapeSuiviDevis(etapesPourType(typeMateriel,v),v,typeMateriel||"Moteur");
  // Étapes validées : rangées PAR NOM (valeur cachée « __etapes_ok ») pour qu'une réponse qui ajoute ou retire une étape ne décale pas les validations ; une fiche plus ancienne (numéros d'étapes) est convertie à l'ouverture.
  // « validees » (numéros) et « actif » (première étape non validée) en sont déduits. Une fois l'Entrée validée, les étapes se remplissent dans n'importe quel ordre (02/11/2026).
  const nomsCourants=nomsValides!==null?nomsValides:(ficheInit?.etapes_validees||[]).map(i=>etapesActives[i]).filter(Boolean);
  const validees=React.useMemo(()=>etapesActives.map((n,i)=>nomsCourants.includes(n)?i:-1).filter(i=>i>=0),[nomsValides,etapesActives.join("|")]);
  const premiereAFaire=etapesActives.findIndex((_,i)=>!validees.includes(i));
  const actif=premiereAFaire<0?Math.max(etapesActives.length-1,0):premiereAFaire;
  const matDefaut=typeMateriel===TYPE_CHEMINEE?"Cheminée":"Moteur";
  const nrMap={};etapesActives.forEach((nomE,iE)=>{if(v[cleNr(nomE)]==="Oui")nrMap[iE]=true;});
  // fiche terminée avant l'ajout de l'étape « Contrôle qualité » : toutes les autres étapes sont faites, le contrôle compte comme fait (la fiche reste « Terminée »)
  useEffect(()=>{
    const iq=etapesActives.indexOf(ETAPE_QUALITE);
    if(ficheInit?.statut!=="Terminée"||iq<0)return;
    setNomsValides(p=>(p===null||p.includes(ETAPE_QUALITE)||!etapesActives.every(n=>n===ETAPE_QUALITE||p.includes(n)))?p:[...p,ETAPE_QUALITE]);
  },[etapesActives.length,ficheInit,nomsValides===null]);
  const typeRef=useRef(typeMateriel);typeRef.current=typeMateriel;
  // la liste des étapes validées (par nom) est écrite à chaque validation ; une fiche ancienne, convertie à l'ouverture, la reçoit au premier enregistrement
  const persisteRef=useRef(false);
  async function ecrireEtapesOk(fid,noms){await db.upsert("fiche_valeurs",[{fiche_id:fid,champ_id:"__etapes_ok",valeur:JSON.stringify(noms)}],"fiche_id,champ_id");persisteRef.current=true;}
  async function ecrireEtapesOkSiBesoin(fid){if(!persisteRef.current&&nomsValides!==null&&nomsValides.length>0)await ecrireEtapesOk(fid,nomsValides);}
  const [avisRail,setAvisRail]=useState(null);
  const [aideDevis,setAideDevis]=useState(false);
  const [offreGarde,setOffreGarde]=useState(false); // « Imprimer la page de garde » proposé juste après la validation de l'étape Entrée (28/10/2026)
  function imprimerPageDeGarde(){lancerImpression(genHtmlPageDeGarde(v,typeMateriel||"Moteur"));setOffreGarde(false);}
  // modifications non enregistrées : on compare l'état courant au dernier état enregistré (pris 1,2 s après le chargement, le temps des préremplissages automatiques)
  const [confirmQuitter,setConfirmQuitter]=useState(false);
  const [chargeFini,setChargeFini]=useState(!ficheInit?.id);
  const baseRef=useRef(null); // {v, c} : valeurs et commentaires tels qu'enregistrés
  const modifie=baseRef.current!==null&&(JSON.stringify(v)!==baseRef.current.v||commentaires!==baseRef.current.c);
  const marquerV=inst=>{const b=baseRef.current||{v:null,c:""};baseRef.current={v:inst,c:b.c};};

  useEffect(()=>{
    if(seedValeurs&&onSeedConsumed)onSeedConsumed();
  },[]);

  // ── Verrou : une seule personne à la fois modifie une fiche ; les autres l'ouvrent en lecture seule (verrouFiche.js) ──
  const ctxVerrou=React.useContext(PersonneCtx);const moiVerrou=ctxVerrou&&ctxVerrou.moi;
  const nomVerrou=moiVerrou?nomComplet(moiVerrou):(sessionTech&&sessionTech!=="—"?sessionTech:"Quelqu'un");
  const [verrou,setVerrou]=useState(null); // {par, depuis, appareil} : fiche tenue par quelqu'un d'autre
  const verrouRef=useRef(null);const evaluerVerrouRef=useRef(null);
  useEffect(()=>{
    if(lecture||!ficheId)return undefined;
    // l'administrateur n'est jamais mis en lecture seule : il reprend la fiche (celui qui l'avait voit alors « reprise par … » à son prochain signe de vie)
    const ctrl=creerVerrou(ficheId,nomVerrou,!!(moiVerrou&&moiVerrou.profil==="admin"));verrouRef.current=ctrl;
    let vivant=true,etaitBloque=false,premiere=true,avaitLaFiche=false;
    // rouvrir la fiche à jour : on libère d'abord notre verrou, pour que la nouvelle ouverture puisse le reprendre aussitôt
    const rouvrir=async()=>{await ctrl.liberer();if(vivant)onReouvrir(ficheId);};
    const evaluer=r=>{
      if(!vivant)return;
      if(!r.ok){etaitBloque=true;setVerrou({par:r.par,depuis:r.depuis,appareil:!!r.appareil,perdu:avaitLaFiche});return;}
      avaitLaFiche=true;
      // la fiche vient d'être libérée alors qu'on la regardait : ce qu'on a à l'écran peut être périmé, on la recharge entièrement
      if(etaitBloque){etaitBloque=false;if(onReouvrir){rouvrir();return;}}
      setVerrou(null);
      // la liste dont on vient d'ouvrir la fiche peut dater : si l'avancement a changé depuis, on rouvre la fiche à jour (avant de saisir quoi que ce soit)
      if(premiere&&!r.hors&&ficheInit&&ficheInit.id===ficheId&&onReouvrir){
        premiere=false;
        db.get("fiches","?id=eq."+ficheId+"&select=etape_active,etapes_validees,statut_chantier").then(rows=>{
          const f=Array.isArray(rows)?rows[0]:null;if(!f||!vivant)return;
          const a=JSON.stringify([f.etape_active,f.etapes_validees,f.statut_chantier]);
          const b=JSON.stringify([ficheInit.etape_active,ficheInit.etapes_validees,ficheInit.statut_chantier]);
          if(a!==b)rouvrir();
        }).catch(()=>{/* sans effet */});
      }
      premiere=false;
    };
    evaluerVerrouRef.current=evaluer;
    ctrl.prendre().then(evaluer);
    const minuteur=setInterval(()=>{ctrl.garder().then(evaluer);},BATTEMENT_MS);
    const auRetour=()=>{if(!document.hidden)ctrl.garder().then(evaluer);};
    const aLaFermeture=()=>ctrl.libererVite();
    document.addEventListener("visibilitychange",auRetour);
    window.addEventListener("pagehide",aLaFermeture);
    return()=>{vivant=false;clearInterval(minuteur);document.removeEventListener("visibilitychange",auRetour);window.removeEventListener("pagehide",aLaFermeture);ctrl.liberer();};
  },[ficheId,lecture]);
  function reessayerVerrou(){const c=verrouRef.current;if(c)c.prendre().then(r=>{if(evaluerVerrouRef.current)evaluerVerrouRef.current(r);});}

  const apercuAutoFait=useRef(false);
  useEffect(()=>{
    if(lecture&&ficheInit?.id&&chargeFini&&!apercuAutoFait.current){apercuAutoFait.current=true;setApercu(true);}
  },[lecture,ficheInit?.id,chargeFini]);
  useEffect(()=>{
    if(ouvrirApercu&&ficheInit?.id){
      // Attendre que les données soient chargées puis ouvrir aperçu
      const t=setTimeout(()=>{setApercu(true);onClearApercu&&onClearApercu();},1200);
      return()=>clearTimeout(t);
    }
  },[ouvrirApercu]);
  useEffect(()=>{
    if(!ficheInit?.id)return;
    db.get("fiche_valeurs","?fiche_id=eq."+ficheInit.id).then(rows=>{if(!Array.isArray(rows))return;const m={};rows.forEach(r=>{m[r.champ_id]=r.valeur;});
      // validations rangées par nom ; une fiche ancienne n'a que des numéros : on les convertit avec la liste d'étapes que donnent ses valeurs
      let noms=null;const brut=m["__etapes_ok"];delete m["__etapes_ok"];
      if(brut){try{const a=JSON.parse(brut);if(Array.isArray(a)){noms=a;persisteRef.current=true;}}catch(e){/* liste illisible : on repart des numéros */}}
      if(noms===null){const ls=insererEtapeSuiviDevis(etapesPourType(typeRef.current,m),m,typeRef.current||"Moteur");noms=(ficheInit.etapes_validees||[]).map(i=>ls[i]).filter(Boolean);}
      setNomsValides(p=>p!==null?p:noms);
      CHAMPS_ECRITS_PAR_SUIVI.forEach(k=>{suiviLuRef.current[k]=m[k]||"";});
      setV(p=>{const merge={...p,...sansLegendes(m)};const d=brouillonInitial;return d&&d.ficheId===ficheInit.id&&d.charge!==false?{...merge,...d.v}:merge;});setCommentaires(m["__commentaires"]||"");setChargeFini(true);});
    db.get("fiche_photos","?fiche_id=eq."+ficheInit.id+"&order=created_at").then(rows=>{if(!Array.isArray(rows))return;setPhotos(rows.map(p=>({...p,url:db.photoUrl(p.storage_path)})));});
    db.get("suivi_pieces","?fiche_id=eq."+ficheInit.id).then(rows=>{if(Array.isArray(rows))setPiecesCommande(rows);});
  },[ficheInit?.id]);
  useEffect(()=>{
    if(verrou)return; // fiche en lecture seule (tenue par quelqu'un d'autre) : rien à récupérer en cas de plantage
    saveDraft({ficheId,typeMateriel,sessionTech,v,actif,validees,nomsValides,statutChantier,charge:chargeFini});
  },[ficheId,typeMateriel,sessionTech,v,actif,validees,nomsValides,statutChantier,verrou,chargeFini]);
  const instantaneRef=useRef({v:"",c:""});instantaneRef.current={v:JSON.stringify(v),c:commentaires};
  useEffect(()=>{
    if(!chargeFini)return undefined;
    const t=setTimeout(()=>{if(baseRef.current===null)baseRef.current={v:instantaneRef.current.v,c:instantaneRef.current.c};},1200);
    return()=>clearTimeout(t);
  },[chargeFini]);
  useEffect(()=>{
    if(!modifie)return undefined;
    const h=e=>{e.preventDefault();e.returnValue="";};
    window.addEventListener("beforeunload",h);
    return()=>window.removeEventListener("beforeunload",h);
  },[modifie]);

const autoSaveTimer=useRef(null);
const onChange=useCallback((id,val)=>setV(p=>{
  const n={...p,[id]:val};
  if(id==="n_cheminee")n.materiel_lieu=val?"Cheminée "+val:"";
  if(id==="client"){const m=String(p.de||"").match(/^D[EV](\d+)$/i);if(m)n.de=(typeRef.current===TYPE_CHEMINEE?"DV":prefixeNumero(val))+m[1];}
  if(id==="rapport_reduction"||id==="vitesse_sortie"){
    const vm=parseFloat((p.vitesse||"").replace("Autre:",""));
    if(!isNaN(vm)&&vm>0){
      if(id==="rapport_reduction"){const r=parseFloat(val);if(!isNaN(r)&&r>0)n.vitesse_sortie=String(Math.round((vm/r)*10)/10);}
      else{const s=parseFloat(val);if(!isNaN(s)&&s>0)n.rapport_reduction=String(Math.round((vm/s)*100)/100);}
    }
  }
  if(CASES_DELAI.includes(id))n.delai_echeance=echeanceFixe(n); // l'échéance est rangée dans la fiche : elle ne bouge plus avec les jours qui passent
  return n;
}),[]);
  const onAutoSaveChamp=useCallback(async(champId,valeur)=>{
    if(!ficheId||!champId||valeur===undefined||valeur==="")return;
    try{await db.upsertChamp(ficheId,champId,valeur);}catch(e){}
  },[ficheId]);
  // chaque photo ajoutée ouvre la fenêtre de son commentaire (LegendesPhotos.js)
  const legendes=useLegendes("fiche_valeurs",ficheId);const demanderLegende=legendes.demander;
  const onPhotoAdded=useCallback(p=>{setPhotos(prev=>[...prev,p]);demanderLegende(p);},[demanderLegende]);
  const photosLegendees=()=>photos.map(p=>({...p,legende:legendes.de(p)}));
  const onPhotoRemoved=useCallback(p=>setPhotos(prev=>prev.filter(x=>x!==p)),[]);

  async function changerStatut(newStatut){setStatutChantier(newStatut);if(ficheId){await db.patch("fiches","?id=eq."+ficheId,{statut_chantier:newStatut});if(onFicheUpdated)onFicheUpdated(ficheId,{statut_chantier:newStatut});}}

  // colonne du planning et cases « matériel en commande / reçu » changées par le suivi des pièces (commande, réception)
  const suiviLuRef=useRef({});
  function poserSuivi(changes){
    if(!Object.keys(changes).length)return;
    setV(p=>({...p,...changes}));
    const b=baseRef.current;
    if(b&&b.v)baseRef.current={...b,v:JSON.stringify({...JSON.parse(b.v),...changes})};
  }
  function suivre(r){
    if(r.statut){setStatutChantier(r.statut);if(ficheId&&onFicheUpdated)onFicheUpdated(ficheId,{statut_chantier:r.statut});}
    CHAMPS_ECRITS_PAR_SUIVI.forEach(k=>{if(r.valeurs[k]!==undefined)suiviLuRef.current[k]=r.valeurs[k];});
    poserSuivi(r.valeurs);
  }
  // avant d'enregistrer : les cases cochées depuis l'onglet Matériel, et que la personne n'a pas changées elle-même, sont reprises de la base
  async function reprendreSuivi(fid,valeurs){
    const rows=await db.get("fiche_valeurs","?fiche_id=eq."+fid+"&champ_id=in.("+CHAMPS_ECRITS_PAR_SUIVI.join(",")+")");
    if(!Array.isArray(rows))throw new Error("la fiche n'a pas pu être relue (connexion ?)");
    const changes={};
    CHAMPS_ECRITS_PAR_SUIVI.forEach(k=>{
      const ecran=valeurs[k]||"",r=rows.find(x=>x.champ_id===k);
      if(r&&ecran===(suiviLuRef.current[k]||"")&&r.valeur!==ecran)changes[k]=r.valeur;
      suiviLuRef.current[k]=k in changes?changes[k]:ecran;
    });
    poserSuivi(changes);
    return {...valeurs,...changes};
  }
  const [demandePieces,setDemandePieces]=useState(null);
  // à la validation d'une étape : les pièces signalées et pas encore demandées sont à confirmer ; celles qui ne sont plus signalées (et pas commandées) sont retirées
  async function preparerPieces(fid,valeurs){
    try{
      const rows=await lirePieces(fid);
      const {nouvelles,modifiees,obsoletes}=comparerPieces(detecterPieces(valeurs,typeMateriel),rows);
      const retraits=obsoletes.map(p=>p.id);
      if(nouvelles.length||modifiees.length){setDemandePieces({fid,nouvelles,modifiees,retraits,stock:await lireStock()});setPiecesCommande(rows);}
      else if(retraits.length){const r=await enregistrerPieces({ficheId:fid,de:valeurs.de,client:valeurs.client||"",qui:auteurPieces(sessionTech,null),retraits});setPiecesCommande(r.pieces);suivre(r);}
      else setPiecesCommande(rows);
    }catch(e){/* la section « Pièces » de la fiche reste disponible */}
  }

  async function sauvegarderComm(){
    if(!ficheId)return;setSavingComm(true);
    try{
      await db.del("fiche_valeurs","?fiche_id=eq."+ficheId+"&champ_id=in.(__commentaires)");
      if(commentaires)await db.post("fiche_valeurs",[{fiche_id:ficheId,champ_id:"__commentaires",valeur:commentaires}]);
      if(baseRef.current)baseRef.current={...baseRef.current,c:commentaires};
    }catch(e){}
    setSavingComm(false);
  }

  // Photos prises avant que la fiche existe : rattachées à la fiche dès sa création (« Enregistrer » ou « Valider »)
  async function rattacherPhotos(fid){
    legendes.rattacher(fid);
    const orphelines=photos.filter(p=>!p.fiche_id);const faites=[];
    for(const p of orphelines){try{const r=await db.post("fiche_photos",{fiche_id:fid,etape:p.etape,categorie_slug:p.categorie_slug,categorie_nom:p.categorie_nom,nom_fichier:p.nom_fichier,storage_path:p.storage_path});if(Array.isArray(r)&&r[0])faites.push(p.storage_path);}catch(e){}}
    if(faites.length)setPhotos(prev=>prev.map(p=>faites.includes(p.storage_path)?{...p,fiche_id:fid}:p));
  }
  // Cheminée : décompte automatique des isolateurs (SNCF 520 ; IMATEQ le nombre saisi), à chaque enregistrement
  async function synchroniserRail(fid){
    if(typeMateriel!==TYPE_CHEMINEE||!fid)return;
    try{
      const r=await synchroniserIsolateursRail({ficheId:fid,dv:v.de,cheminee:v.n_cheminee,type:v.cheminee_origine,nb:v.isolateurs_changes,par:sessionTech});
      setAvisRail(r&&r.absente?"Le stock RAIL n'est pas encore activé : les isolateurs ne sont pas décomptés. L'administrateur doit l'activer (Stock, onglet RAIL).":null);
    }catch(e){/* sans effet sur l'enregistrement de la fiche */}
  }

  async function savePartiel(idxEtape){
    if(saving)return false;
    setSaving(true);setErreur(null);
    let reussi=false;
    try{
      let fid=ficheId,vf=v;
      const toutFini=etapesActives.every((_,i)=>validees.includes(i));
      if(!fid){
        const res=await db.post("fiches",{de:v.de,materiel:v.materiel_lieu||matDefaut,client:v.client||"",statut:"En cours",statut_chantier:statutChantier||"A_demonter",etape_active:actif,etapes_validees:validees,type_materiel:typeMateriel||"Moteur"});
        fid=Array.isArray(res)?res[0]?.id:res?.id;
        if(!fid)throw new Error("Impossible de créer la fiche");
        setFicheId(fid);
        await rattacherPhotos(fid);
      }else{
        vf=await reprendreSuivi(fid,v);
        const passeARemonter=suiviDevisComplet(vf)&&attendDevis(statutChantier,STATUTS_CHANTIER);
        // des pièces commandées sont encore attendues : « En commande » plutôt que « À remonter »
        const colonne=passeARemonter&&(await lirePieces(fid).catch(()=>[])).some(attendue)?"En_commande":"A_remonter";
        const patchSC=passeARemonter?{statut_chantier:colonne}:{};
        await db.patch("fiches","?id=eq."+fid,{de:v.de,client:v.client||"",materiel:v.materiel_lieu||matDefaut,statut:toutFini?"Terminée":"En cours",...patchSC});
        if(passeARemonter){setStatutChantier(colonne);onFicheUpdated(fid,{statut_chantier:colonne});}
      }
      const champs=Object.keys(vf).filter(k=>vf[k]!==undefined&&vf[k]!=="");
      if(champs.length>0){
        const rows=champs.map(k=>({fiche_id:fid,champ_id:k,valeur:String(vf[k])}));
        for(let i=0;i<rows.length;i+=50){
          await db.upsert("fiche_valeurs",rows.slice(i,i+50),"fiche_id,champ_id");
        }
      }
      await ecrireEtapesOkSiBesoin(fid);
      await synchroniserRail(fid);
      setFlash("saved_partiel");setTimeout(()=>setFlash(null),2000);
      if(fid)onFicheUpdated(fid,{de:v.de,client:v.client||"",materiel:v.materiel_lieu||matDefaut});
      marquerV(JSON.stringify(vf));
      clearDraft();reussi=true;
    }catch(e){setErreur(e.message||"Erreur de sauvegarde");}
    setSaving(false);
    return reussi;
  }
  // Enregistre toutes les valeurs de la fiche sans valider d'étape : étape déjà validée que l'on modifie, ou « Enregistrer et quitter ».
  // Les valeurs vidées par l'utilisateur sont supprimées de la base (l'enregistrement simple ne supprimait rien).
  async function enregistrerModifs(nomEtape){
    if(saving)return false;
    if(!ficheId)return await savePartiel(actif);
    setSaving(true);setErreur(null);
    try{
      const toutFini=etapesActives.every((_,i)=>validees.includes(i));
      await db.patch("fiches","?id=eq."+ficheId,{de:v.de,client:v.client||"",materiel:v.materiel_lieu||matDefaut,statut:toutFini?"Terminée":"En cours",...(nomsValides!==null?{etape_active:actif,etapes_validees:validees}:{})});
      const vf=await reprendreSuivi(ficheId,v);
      const rows=Object.keys(vf).filter(k=>!k.startsWith("__")&&vf[k]!==undefined&&vf[k]!=="").map(k=>({fiche_id:ficheId,champ_id:k,valeur:String(vf[k])}));
      for(let i=0;i<rows.length;i+=50)await db.upsert("fiche_valeurs",rows.slice(i,i+50),"fiche_id,champ_id");
      const vides=Object.keys(vf).filter(k=>!k.startsWith("__")&&vf[k]==="");
      for(let i=0;i<vides.length;i+=40)await db.del("fiche_valeurs","?fiche_id=eq."+ficheId+"&champ_id=in.("+vides.slice(i,i+40).map(encodeURIComponent).join(",")+")");
      await ecrireEtapesOkSiBesoin(ficheId);
      if(nomEtape)await db.post("fiche_historique",{fiche_id:ficheId,technicien:sessionTech,action:"Étape modifiée",etape:nomEtape});
      await synchroniserRail(ficheId);
      onFicheUpdated(ficheId,{de:v.de,client:v.client||"",materiel:v.materiel_lieu||matDefaut});
      marquerV(JSON.stringify(vf));clearDraft();
      setFlash("saved_partiel");setTimeout(()=>setFlash(null),2000);
      if(nomEtape)await preparerPieces(ficheId,vf);
      setSaving(false);
      return true;
    }catch(e){setErreur(e.message||"Erreur d'enregistrement");setSaving(false);return false;}
  }
  // Sortie de la fiche : si des modifications ne sont pas enregistrées, on demande d'abord
  function quitter(){clearDraft();onRetour();}
  function demanderSortie(){if(modifie)setConfirmQuitter(true);else quitter();}
  // Bouton « 💾 » de l'en-tête épinglé : enregistre la fiche (valeurs, commentaires) sans valider d'étape et sans quitter
  async function enregistrerFiche(){
    if(saving)return;
    if(ficheId&&baseRef.current&&commentaires!==baseRef.current.c)await sauvegarderComm();
    await enregistrerModifs(null);
  }
  async function enregistrerEtQuitter(){
    if(ficheId&&baseRef.current&&commentaires!==baseRef.current.c)await sauvegarderComm();
    const ok=await enregistrerModifs(null);
    if(ok){setConfirmQuitter(false);quitter();}
  }
  async function save(idx){
    setSaving(true);setErreur(null);
    try{
      // date de fin des travaux : fixée à la 1re validation du remontage, ensuite on la garde
      const dateFin=!v.date_fin_travaux&&etapesActives[idx]===etapeDeFin(etapesActives)?today():"";
      let vf=dateFin?{...v,date_fin_travaux:dateFin}:v;
      let fid=ficheId;const newNoms=[...new Set([...nomsCourants,etapesActives[idx]])];const newVal=etapesActives.map((n,i)=>newNoms.includes(n)?i:-1).filter(i=>i>=0);const toutFini=etapesActives.every((_,i)=>newVal.includes(i));const suivante=etapesActives.findIndex((_,i)=>!newVal.includes(i));const etapeSuivante=suivante<0?Math.max(etapesActives.length-1,0):suivante;const declencheDevis=etapesActives[idx]===ETAPE_DECLENCHE_DEVIS[typeMateriel||"Moteur"];
      let scCourant=statutChantier;
      if(fid){const f=await db.get("fiches","?id=eq."+fid+"&select=statut_chantier");if(Array.isArray(f)&&f[0]&&f[0].statut_chantier)scCourant=f[0].statut_chantier;}
      if(fid)vf=await reprendreSuivi(fid,vf);
      let newSC=scCourant;
      if(declencheDevis&&scCourant==="A_demonter")newSC=vf.devis_necessaire==="Non"?"A_remonter":"Devis";
      if(suiviDevisComplet(vf)&&attendDevis(scCourant,STATUTS_CHANTIER))newSC="A_remonter";
      // des pièces commandées sont attendues : la fiche qui avance (ou dont le devis vient d'être accepté) attend en « En commande »
      if(fid&&(newSC!==scCourant||etapesActives[idx]===ETAPE_SUIVI_DEVIS)){const p=await lirePieces(fid).catch(()=>[]);if(p.some(attendue)&&peutPasserEnCommande(newSC,vf))newSC="En_commande";}
      if(!fid){
        const res=await db.post("fiches",{de:v.de,materiel:v.materiel_lieu||matDefaut,client:v.client||"",statut:toutFini?"Terminée":"En cours",statut_chantier:newSC,etape_active:etapeSuivante,etapes_validees:newVal,type_materiel:typeMateriel||"Moteur"});
        fid=Array.isArray(res)?res[0]?.id:res?.id;if(!fid)throw new Error("Impossible de créer la fiche");setFicheId(fid);
        await rattacherPhotos(fid);
        await ecrireValeursFiche(fid,vf);
      }else{
        // fiche existante : les valeurs d'abord ; si la base refuse, l'étape n'est pas comptée validée et rien n'a été supprimé
        await ecrireValeursFiche(fid,vf);
        const maj=await db.patch("fiches","?id=eq."+fid,{de:v.de,client:v.client||"",materiel:v.materiel_lieu||matDefaut,statut:toutFini?"Terminée":"En cours",statut_chantier:newSC,etape_active:etapeSuivante,etapes_validees:newVal});
        if(!Array.isArray(maj))throw new Error("la fiche n'a pas pu être mise à jour (connexion ?)");
        setStatutChantier(newSC);
      }
      await ecrireEtapesOk(fid,newNoms);
      await synchroniserRail(fid);
      await db.post("fiche_historique",{fiche_id:fid,technicien:sessionTech,action:"Étape validée",etape:etapesActives[idx]});
      if(onFicheUpdated)onFicheUpdated(fid,{statut:toutFini?"Terminée":"En cours",statut_chantier:newSC});
      setNomsValides(newNoms);setFlash(idx);setTimeout(()=>setFlash(null),3000);onFicheUpdated(fid,{de:v.de,client:v.client||"",materiel:v.materiel_lieu||matDefaut,statut_chantier:newSC});
      if(dateFin)setV(p=>({...p,date_fin_travaux:dateFin}));
      marquerV(JSON.stringify(vf));
      clearDraft();
      if(idx===0)setOffreGarde(true);
      await preparerPieces(fid,vf);
    }catch(e){setErreur("Erreur : "+e.message);}finally{setSaving(false);}
  }

  const prog=Math.round((validees.length/etapesActives.length)*100);const chem=cheminFiche(v);const st=statutInfo(statutChantier);

  // Fiche tenue par quelqu'un d'autre : lecture seule (on peut regarder l'aperçu, pas modifier)
  if(verrou)return(<div style={{maxWidth:"var(--lp,800px)",margin:"0 auto",padding:"28px 16px",textAlign:"center"}}>
    <div role="status" style={{background:"#FFF8E1",border:"1.5px solid #E8720C",borderRadius:12,padding:"18px 16px",color:"#8A4B00"}}>
      <p style={{fontSize:30,margin:"0 0 6px"}}>🔒</p>
      <p style={{fontSize:16,fontWeight:700,margin:"0 0 6px"}}>{verrou.perdu?"Fiche reprise par "+verrou.par:verrou.appareil?"Fiche déjà ouverte sur un autre appareil":"Fiche en cours de modification par "+verrou.par}</p>
      {verrou.perdu&&<p style={{fontSize:13,margin:"0 0 6px",fontWeight:700,color:"#D73A49"}}>⚠ Vos modifications non enregistrées n'ont pas été prises en compte.</p>}
      <p style={{fontSize:13,margin:"0 0 4px",fontWeight:600}}>{v.de||ficheInit?.de||""}{v.client?" · "+v.client:""}</p>
      <p style={{fontSize:13,margin:0,lineHeight:1.5}}>{verrou.appareil?"Vous l'avez ouverte":"Ouverte"} depuis {new Date(verrou.depuis).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})}. Pour éviter les doublons, elle s'ouvre en <b>lecture seule</b> tant qu'elle est utilisée. Elle se libère dès que la personne quitte la fiche (ou après 5 minutes sans activité).</p>
    </div>
    <div style={{display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap",marginTop:16}}>
      <button type="button" style={{...S.p1,opacity:chargeFini?1:0.5}} disabled={!chargeFini} onClick={()=>setApercu(true)}>{chargeFini?"👁 Voir la fiche (lecture seule)":"Chargement…"}</button>
      <button type="button" style={S.p2} onClick={reessayerVerrou}>🔄 Réessayer</button>
      <button type="button" style={S.p2} onClick={()=>{clearDraft();onRetour();}}>← Retour à la liste</button>
    </div>
    {apercu&&<ApercuFiche v={v} photos={photosLegendees()} statutChantier={statutChantier} commentaires={commentaires} pieces={piecesCommande} nrMap={nrMap} champsData={champsActifs} etapesData={etapesActives} onClose={()=>{setApercu(false);document.body.style.overflow="";}}/>}
  </div>);

  if(lecture)return(<div style={{maxWidth:"var(--lp,800px)",margin:"0 auto",padding:"40px 16px",textAlign:"center",color:"#6B7280"}}>
    {!apercu&&(chargeFini?<button type="button" style={S.p1} onClick={()=>setApercu(true)}>👁 Voir l'aperçu</button>:"Chargement de l'aperçu…")}
    {apercu&&<ApercuFiche v={v} photos={photosLegendees()} statutChantier={statutChantier} commentaires={commentaires} pieces={piecesCommande} nrMap={nrMap} champsData={champsActifs} etapesData={etapesActives} onClose={()=>{setApercu(false);document.body.style.overflow="";onRetour();}}/>}
    <div style={{marginTop:16}}><button style={S.p2} onClick={onRetour}>← Retour à la liste</button></div>
  </div>);

  return(<LegendesCtx.Provider value={legendes}><div style={{maxWidth:"var(--lp,800px)",margin:"0 auto",paddingBottom:40}}>
    {confirmQuitter&&<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",zIndex:400,display:"flex",alignItems:"center",justifyContent:"center",padding:16}} onClick={e=>{if(e.target===e.currentTarget&&!saving)setConfirmQuitter(false);}}><div role="dialog" aria-label="Enregistrer avant de quitter" style={{background:"#fff",borderRadius:14,padding:"24px 22px",maxWidth:400,width:"100%",boxShadow:"0 8px 40px rgba(0,0,0,0.25)"}}><p style={{fontSize:17,fontWeight:700,margin:"0 0 6px"}}>Enregistrer avant de quitter ?</p><p style={{fontSize:13,color:"#6B7280",margin:"0 0 16px"}}>Des modifications de cette fiche n'ont pas été enregistrées.</p>{erreur&&<div style={{...S.alert,marginBottom:10}}>{erreur}</div>}<button disabled={saving} onClick={enregistrerEtQuitter} style={{...S.p1,width:"100%",justifyContent:"center",marginBottom:8,opacity:saving?0.6:1}}>{saving?"💾 Enregistrement…":"💾 Enregistrer et quitter"}</button><button disabled={saving} onClick={()=>{setConfirmQuitter(false);quitter();}} style={{...S.pDanger,width:"100%",marginBottom:8,opacity:saving?0.6:1}}>Quitter sans enregistrer</button><button disabled={saving} onClick={()=>setConfirmQuitter(false)} style={{...S.p2,width:"100%",justifyContent:"center"}}>Annuler, rester sur la fiche</button></div></div>}
    {apercu&&<ApercuFiche v={v} photos={photosLegendees()} statutChantier={statutChantier} commentaires={commentaires} pieces={piecesCommande} nrMap={nrMap} champsData={champsActifs} etapesData={etapesActives} onClose={()=>{setApercu(false);document.body.style.overflow="";}}/>}
    {/* En-tête de la fiche : épinglé en haut (juste sous la barre de l'appli) sur PC, tablette et téléphone */}
    <div className="entete-fiche" style={{background:"#1B4F8A",color:"#fff",padding:etroit?"6px 12px":"10px 16px",position:"sticky",top:hautApp,zIndex:90,boxShadow:"0 2px 6px rgba(0,0,0,0.25)"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:etroit?6:8}}>
        <div style={{minWidth:0,flex:"1 1 220px"}}><p style={{margin:0,fontSize:12,fontWeight:700,overflowWrap:"anywhere"}}>{v.de} · {v.client||"Client"} · {[v.type_materiel_libre,v.materiel_lieu].filter(Boolean).join(" — ")||typeMateriel||"Moteur"}</p>{!etroit&&<p style={{margin:0,fontSize:10,opacity:0.7,overflowWrap:"anywhere"}}>📁 {chem.client}/{chem.de}/{chem.mat} · {typeMateriel||"Moteur"}</p>}</div>
        <div style={{display:"flex",alignItems:"center",gap:etroit?6:8,flexWrap:"wrap"}}>
          <select value={statutChantier} onChange={e=>changerStatut(e.target.value)} style={{padding:"3px 8px",borderRadius:20,border:"1.5px solid "+st.color,fontSize:11,fontWeight:600,color:st.color,background:st.bg,cursor:"pointer"}}>{STATUTS_CHANTIER.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select>
          {!etroit&&<div style={{background:"rgba(255,255,255,0.2)",borderRadius:20,height:6,width:80}}><div style={{background:"#E8720C",height:6,borderRadius:20,width:prog+"%",transition:"width .4s"}}/></div>}
          {largeurEcran>=360&&<span style={{fontSize:11,opacity:0.85}}>{prog}%</span>}
          <button style={{...S.p2,fontSize:11,padding:"4px 10px"}} onClick={()=>{setApercu(true);document.body.style.overflow="hidden";}}>👁</button><button type="button" disabled={saving} onClick={enregistrerFiche} title="Enregistrer la fiche" aria-label="Enregistrer la fiche" style={{...S.p2,fontSize:11,padding:"4px 10px",...(saving?{opacity:0.6}:flash==="saved_partiel"?{background:"#22863A",color:"#fff",border:"none"}:erreur?{background:"#D73A49",color:"#fff",border:"none"}:(!ficheId||modifie)?{background:"#E8720C",color:"#fff",border:"none"}:{})}}>{saving?"⏳":flash==="saved_partiel"?"✅"+(etroit?"":" Enregistré"):erreur?"⚠"+(etroit?"":" Réessayer"):"💾"+(etroit?"":" Enregistrer")}</button><button style={{...S.p2,fontSize:11,padding:"4px 10px",background:"#22863A",color:"#fff",border:"none"}} onClick={()=>imprimerFiche(v,photos,statutChantier,commentaires,piecesCommande,{},champsActifs,etapesActives)}>📄</button><button style={{...S.p2,fontSize:11,padding:"4px 10px"}} onClick={demanderSortie} aria-label="Retour" title="Retour à la liste">{etroit?"←":"← Retour"}</button>
        </div>
      </div>
    </div>
    <div style={{padding:"16px 16px 0"}}>
      {flash==="saved_partiel"&&<div style={{...S.ok,background:"#EEF4FF",color:"#1B4F8A",border:"1px solid #D6E4F7"}}>💾 Données sauvegardées.</div>}{flash!==null&&flash!=="saved_partiel"&&<div style={S.ok}>✅ Étape "{etapesActives[flash]}" enregistrée.</div>}{offreGarde&&<div style={{...S.info,flexWrap:"wrap",justifyContent:"space-between"}}><span>📄 Entrée validée : imprimez la page de garde (une feuille A4) pour le dossier papier.</span><span style={{display:"flex",gap:8}}><button type="button" style={{...S.p1,fontSize:12,padding:"6px 12px"}} onClick={imprimerPageDeGarde}>🖨 Imprimer la page de garde</button><button type="button" style={{...S.p2,fontSize:12,padding:"6px 10px"}} onClick={()=>setOffreGarde(false)} aria-label="Fermer">✕</button></span></div>}
      {erreur&&<div style={{...S.alert,marginBottom:14}}>{erreur}</div>}
      {ficheId&&<BandeauArchive photos={photos} ficheId={ficheId} zip={v.__archive_zip} onRamene={async()=>{const rows=await db.get("fiche_photos","?fiche_id=eq."+ficheId+"&order=created_at");if(Array.isArray(rows))setPhotos(rows.map(p=>({...p,url:db.photoUrl(p.storage_path)})));}}/>}
      {avisRail&&<div style={{...S.alert,marginBottom:14,background:"#FFF8E1",borderColor:"#E8720C",color:"#8A4B00"}}>⚠ {avisRail}</div>}
      {etapesActives.map((nom,i)=><SectionEtape key={nom} nom={nom} idx={i} total={etapesActives.length} actif={actif} pret={chargeFini} validees={validees} v={v} nr={!!nrMap[i]} onChange={onChange} onNR={()=>onChange(cleNr(nom),v[cleNr(nom)]==="Oui"?"Non":"Oui")} onValider={()=>save(i)} onSauvegarder={()=>savePartiel(i)} onEnregistrerEtape={()=>enregistrerModifs(nom)} onAutoSaveChamp={onAutoSaveChamp} sessionTech={sessionTech} techs={techs} clients={clients} onAddClient={onAddClient} saving={saving} ficheId={ficheId} cheminBase={chem.chemin} categories={categoriesDuType(categories,typeMateriel)} photos={photos} onPhotoAdded={onPhotoAdded} onPhotoRemoved={onPhotoRemoved} champsSource={champsActifs} onPageDeGarde={i===0?imprimerPageDeGarde:null}/>)}

      <SectionMaterielCommander v={v} ficheId={ficheId} de={v.de} client={v.client||""} piecesInit={piecesCommande} onSave={setPiecesCommande} typeMateriel={typeMateriel} qui={sessionTech} onSuite={suivre} pret={chargeFini} enCours={saving||!!demandePieces}/>
      {demandePieces&&<ConfirmationPieces demande={demandePieces} fiche={{de:v.de,client:v.client||""}} qui={sessionTech} onFermer={()=>setDemandePieces(null)} onFait={r=>{setDemandePieces(null);setPiecesCommande(r.pieces);suivre(r);}}/>}
      {onOuvrirCommandes&&<SectionCommandesLiees de={v.de} onOuvrirCommandes={onOuvrirCommandes}/>}

      <div style={{...S.card,marginTop:8}}>
        <p style={{fontSize:13,fontWeight:700,margin:"0 0 10px"}}>💬 Commentaires divers</p>
        <div style={{display:"flex",gap:6,alignItems:"flex-start"}}>
          <textarea value={commentaires} onChange={e=>setCommentaires(e.target.value)} placeholder="Observations, remarques générales..." style={{...S.inp,minHeight:70,resize:"vertical",fontFamily:"inherit",flex:1}}/>
          <BoutonDictee onTexte={txt=>setCommentaires(appendTexte(commentaires,txt))}/>
        </div>
        <div style={{display:"flex",justifyContent:"flex-end",marginTop:8}}>
          <button onClick={sauvegarderComm} disabled={savingComm||!ficheId} style={{...S.p1,fontSize:12,padding:"6px 14px",opacity:ficheId?1:0.5}}>{savingComm?"…":"💾 Sauvegarder"}</button>
        </div>
      </div>

      <div style={{...S.card,border:"2px solid "+(validees.length===etapesActives.length?"#22863A":"#E2E6EA")}}>
        {validees.length===etapesActives.length&&<div style={{textAlign:"center",marginBottom:16}}>
          <div style={{fontSize:32,marginBottom:6}}>🎉</div>
          <p style={{fontSize:16,fontWeight:800,color:"#22863A",margin:0}}>Fiche complète !</p>
        </div>}
        <p style={{fontSize:12,color:"#6B7280",margin:"0 0 10px"}}>📁 {chem.client} / {chem.de} / {chem.mat} · {photos.length} photo{photos.length>1?"s":""}</p>
        <div style={{marginBottom:12}}><SelecteurStatut statutId={statutChantier} onChange={changerStatut}/></div>
        <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
          <button style={S.p1} onClick={()=>{setApercu(true);document.body.style.overflow="hidden";}}>👁 Aperçu fiche</button>
          <button style={S.p2} onClick={()=>telechargerHtml(genHtml(v,photos,statutChantier,commentaires,piecesCommande,{},champsActifs,etapesActives),"Fiche_"+(v.de||"sans_de")+"_"+(v.client||""))}>⬇ Télécharger</button>
          <button style={{...S.p1,background:"#22863A"}} onClick={()=>imprimerFiche(v,photos,statutChantier,commentaires,piecesCommande,{},champsActifs,etapesActives)}>📄 Imprimer / PDF</button>
          <button style={{...S.p2,opacity:ficheId?1:0.5}} disabled={!ficheId} onClick={()=>onOpenRapport(ficheId)}>📧 Rapport client</button>
          {voitAideDevis(moiVerrou)&&<button type="button" style={{...S.p2,color:"#8A4B00",borderColor:"#E8720C"}} onClick={()=>setAideDevis(true)}>🧾 Aide au devis</button>}
          {aideDevis&&<AideDevis fiche={{id:ficheId,de:v.de,client:v.client,type:typeMateriel||"Moteur"}} charger={async()=>({valeurs:{...v,__etapes_ok:JSON.stringify(nomsCourants)},commentaires})} modele={modeleFiche(typeMateriel)} detecter={detecterPieces} onFermer={()=>setAideDevis(false)}/>}
          <button style={S.p2} onClick={demanderSortie}>← Retour</button>
        </div>
      </div>
    </div>
  </div>
  <FenetreLegende L={legendes} Dictee={BoutonDictee}/>
  </LegendesCtx.Provider>);
}


// ═══════════════════════════════════════════════════
// PAGE FICHE CHANTIER
// ═══════════════════════════════════════════════════

const TYPES_CHANTIER=["Pompe","Moteur","Moto-réducteur","Ventilation","Autre"];
const MANUTENTION_OPTIONS=["Pont roulant","Chariot élévateur","Palan","Transpalette","Outillage manuel","Chèvre","Élingues","Diable électrique"];

function ChampMarque({valeur,onChange,marques}){
  var listeSansAutre=marques.filter(function(m){return m!=="Autre";});
  var estConnue=listeSansAutre.includes(valeur);
  var [modeAutre,setModeAutre]=React.useState(!!valeur&&!estConnue);
  return(<div style={{display:"flex",flexDirection:"column",gap:6}}>
    <select value={modeAutre?"Autre":(valeur||"")} onChange={function(e){if(e.target.value==="Autre"){setModeAutre(true);onChange("");}else{setModeAutre(false);onChange(e.target.value);}}} style={S.sel}>
      <option value="">{"— Sélectionner —"}</option>
      {listeSansAutre.map(function(m){return <option key={m}>{m}</option>;})}
      <option value="Autre">{"Autre"}</option>
    </select>
    {modeAutre&&<input type="text" placeholder="Préciser la marque..." value={valeur||""} onChange={function(e){onChange(e.target.value);}} style={S.inp}/>}
  </div>);
}
// Étape de fiche atelier : la personne qui a ouvert l'appli est cochée d'office. Si on décoche son nom, l'appli demande
// qui utilise l'application ; la personne choisie devient celle qui a ouvert (en-tête) et se coche à sa place.
// Cocher un deuxième technicien ne pose aucune question.
// Profil Admin : aucune case cochée d'office et aucune question, on coche et décoche les techniciens comme on veut (demande du 27/10/2026).
function ChampTechnicienAuto({valeur,onChange,techs}){
  const ctx=React.useContext(PersonneCtx);
  const estAdmin=!!(ctx&&ctx.moi&&ctx.moi.profil==="admin");
  const ini=!estAdmin&&ctx&&ctx.moi&&ctx.moi.initiales?String(ctx.moi.initiales):"";
  const dernier=useRef(valeur);dernier.current=valeur;
  const liste=t=>String(t||"").split(",").map(x=>x.trim()).filter(Boolean);
  useEffect(()=>{if(ini&&!String(dernier.current||"").trim())onChange(ini);},[ini]);
  function modifier(nv){
    const avant=liste(dernier.current),apres=liste(nv);
    const decocheMoi=ini&&avant.includes(ini)&&!apres.includes(ini);
    onChange(nv);
    if(!decocheMoi||!ctx||!ctx.demander)return;
    ctx.demander(p=>{
      if(!p){onChange(avant.join(", "));return;}                       // annulé : on remet comme avant
      const sans=apres.filter(x=>x!==ini);
      const nouveau=p.initiales&&!sans.includes(p.initiales)?[...sans,p.initiales]:sans;
      onChange(nouveau.join(", "));
    });
  }
  return <ChampTechniciensMultiples valeur={valeur} onChange={modifier} techs={techs}/>;
}

function ChampTechniciensMultiples({valeur,onChange,techs}){
  var parts=(valeur||"").split(",").map(function(s){return s.trim();}).filter(Boolean);
  var listeConnue=techs.filter(function(t){return t!=="Autre";});
  var connus=parts.filter(function(p){return listeConnue.includes(p);});
  var autres=parts.filter(function(p){return !listeConnue.includes(p);}).join(", ");
  function toggle(t){
    var n=connus.includes(t)?connus.filter(function(x){return x!==t;}):connus.concat([t]);
    onChange(n.concat([autres]).filter(Boolean).join(", "));
  }
  return(<div>
    <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:6}}>
      {listeConnue.map(function(t){return(<span key={t} onClick={function(){toggle(t);}} style={{padding:"6px 12px",borderRadius:20,border:"1.5px solid "+(connus.includes(t)?"#1B4F8A":"#D1D5DB"),background:connus.includes(t)?"#EEF4FF":"#fff",color:connus.includes(t)?"#1B4F8A":"#1A1A2E",fontSize:12,fontWeight:connus.includes(t)?700:500,cursor:"pointer",userSelect:"none"}}>{t}</span>);})}
    </div>
    <input type="text" value={autres} onChange={function(e){onChange(connus.concat([e.target.value]).filter(Boolean).join(", "));}} placeholder="Autre(s) technicien(s)..." style={S.inp}/>
  </div>);
}
function ChampTags({valeur,onChange,options}){
  var set=new Set((valeur||"").split(",").map(function(s){return s.trim();}).filter(Boolean));
  function toggle(o){
    var n=new Set(set);
    if(n.has(o))n.delete(o);else n.add(o);
    onChange(Array.from(n).join(", "));
  }
  return(<div style={{display:"flex",flexWrap:"wrap",gap:6}}>
    {options.map(function(o){return(<span key={o} onClick={function(){toggle(o);}} style={{padding:"6px 12px",borderRadius:20,border:"1.5px solid "+(set.has(o)?"#1B4F8A":"#D1D5DB"),background:set.has(o)?"#EEF4FF":"#fff",color:set.has(o)?"#1B4F8A":"#1A1A2E",fontSize:12,fontWeight:set.has(o)?700:500,cursor:"pointer",userSelect:"none"}}>{o}</span>);})}
  </div>);
}

const INFOS_CHANTIER_COMMUN=[
  {id:"ch_de",label:"N° DE",type:"text",required:true,groupe:"ch_de_client"},
  {id:"ch_client",label:"Client",type:"client",required:true,groupe:"ch_de_client"},
  {id:"ch_date",label:"Date d'intervention",type:"date",required:true,groupe:"ch_date_lieu"},
  {id:"ch_adresse",label:"Lieu du chantier / Adresse",type:"text",required:false,groupe:"ch_date_lieu"},
  {id:"ch_contact",label:"Contact sur place",type:"contact",required:false,remplit:{telephone:"ch_tel",mail:"ch_mail"}},
  {id:"ch_tel",label:"Téléphone contact",type:"text",required:false,groupe:"ch_tel_mail"},
  {id:"ch_mail",label:"Mail contact",type:"text",required:false,groupe:"ch_tel_mail"},
  {id:"ch_type_travaux",label:"Type de travaux",type:"select",options:["Maintenance préventive","Maintenance corrective","Mise en service","Dépannage","Contrôle / Diagnostic","Remplacement","Installation","Autre"],required:true,groupe:"ch_travaux"},
  {id:"ch_travaux_precision",label:"Précision (si Autre / complément)",type:"text",required:false,groupe:"ch_travaux"},
  {id:"ch_tech",label:"Technicien(s)",type:"techniciens_multi",required:true},
  {id:"ch_entretien_atelier",label:"Entretien en atelier",type:"case_atelier",required:false},
];
const IDENT_CHANTIER_BASE={
  "Pompe":[
    {id:"ch_eq_marque",label:"Marque",type:"marque",marques:MARQUES_POMPE,required:false},
    {id:"ch_eq_ref",label:"Référence / Modèle",type:"text",required:false},
    {id:"ch_eq_serie",label:"N° de série",type:"text",required:false},
    {id:"ch_eq_type",label:"Type de pompe",type:"select",options:["Centrifuge","Immergée","Doseuse","À vis","À engrenages","Autre"],required:false},
    {id:"ch_eq_puissance",label:"Puissance (kW)",type:"text",required:false},
    {id:"ch_eq_vitesse",label:"Vitesse (tr/min)",type:"text",required:false},
  ],
  "Moteur":[
    {id:"ch_eq_marque",label:"Marque",type:"marque",marques:MARQUES_MOTEUR,required:false},
    {id:"ch_eq_type",label:"Type de moteur",type:"text",required:false},
    {id:"ch_eq_serie",label:"N° de série",type:"text",required:false},
    {id:"ch_eq_puissance",label:"Puissance (kW)",type:"text",required:false},
    {id:"ch_eq_vitesse",label:"Vitesse (tr/min)",type:"text",required:false},
    {id:"ch_eq_fixation",label:"Type de fixation",type:"text",required:false},
  ],
  "Moto-réducteur":[
    {id:"ch_eq_marque",label:"Marque",type:"marque",marques:MARQUES_REDUCTEUR,required:false},
    {id:"ch_eq_ref",label:"Référence / Modèle",type:"text",required:false},
    {id:"ch_eq_serie",label:"N° de série",type:"text",required:false},
    {id:"ch_eq_puissance",label:"Puissance (kW)",type:"text",required:false},
    {id:"ch_eq_vitesse",label:"Vitesse de sortie (tr/min)",type:"text",required:false},
    {id:"ch_eq_rapport",label:"Rapport de réduction",type:"text",required:false},
    {id:"ch_eq_fixation",label:"Type de fixation",type:"text",required:false},
  ],
  "Ventilation":[
    {id:"ch_eq_marque",label:"Marque",type:"text",required:false},
    {id:"ch_eq_ref",label:"Référence / Modèle",type:"text",required:false},
    {id:"ch_eq_serie",label:"N° de série",type:"text",required:false},
    {id:"ch_eq_type",label:"Type",type:"select",options:["VMC simple flux","VMC double flux","Extracteur","Caisson de ventilation","Autre"],required:false},
  ],
  "Autre":[
    {id:"ch_eq_nom",label:"Nom de l'équipement",type:"text",required:false},
    {id:"ch_eq_marque",label:"Marque",type:"text",required:false},
    {id:"ch_eq_ref",label:"Référence",type:"text",required:false},
    {id:"ch_eq_serie",label:"N° de série",type:"text",required:false},
  ],
};
// Chaque type d'équipement commence par "Matériel / Identification lieux" (comme la fiche atelier) : c'est ce libellé
// qui range la fiche dans le dossier client > N° DE. Les champs courts sont rangés par deux, côte à côte.
const PAIRES_IDENT_CHANTIER={
  "Pompe":[["ch_eq_marque","ch_eq_ref"],["ch_eq_serie","ch_eq_type"],["ch_eq_puissance","ch_eq_vitesse"]],
  "Moteur":[["ch_eq_marque","ch_eq_type"],["ch_eq_serie","ch_eq_fixation"],["ch_eq_puissance","ch_eq_vitesse"]],
  "Moto-réducteur":[["ch_eq_marque","ch_eq_ref"],["ch_eq_serie","ch_eq_fixation"],["ch_eq_puissance","ch_eq_vitesse"]],
  "Ventilation":[["ch_eq_marque","ch_eq_ref"],["ch_eq_serie","ch_eq_type"]],
  "Autre":[["ch_eq_marque","ch_eq_ref"]],
};
const IDENTIFICATION_CHANTIER_PAR_TYPE=Object.fromEntries(Object.entries(IDENT_CHANTIER_BASE).map(function(e){
  var groupes={};
  (PAIRES_IDENT_CHANTIER[e[0]]||[]).forEach(function(p,i){p.forEach(function(id){groupes[id]="ch_id"+i;});});
  var champs=e[1].filter(function(c){return c.id!=="ch_eq_nom";}).map(function(c){return groupes[c.id]?Object.assign({},c,{groupe:groupes[c.id]}):c;});
  return [e[0],[{id:"ch_eq_nom",label:"Matériel / Identification lieux",type:"text",required:true}].concat(champs)];
}));
const OBSERVATIONS_CHANTIER_COMMUN=[
  {id:"ch_etat_general",label:"État général",type:"select",options:["Bon","Moyen","Mauvais","À surveiller"],required:false},
  {id:"ch_anomalies",label:"Anomalies constatées",type:"textarea",required:false},
  {id:"ch_preconisations",label:"Préconisations",type:"textarea",required:false},
  {id:"ch_suite",label:"Suite à donner",type:"select",options:["Aucune","À planifier","Urgent","Devis nécessaire"],required:false},
  {id:"ch_manutention",label:"Moyens de manutention",type:"tags",options:MANUTENTION_OPTIONS,required:false},
  {id:"ch_manutention_autre",label:"Autre moyen",type:"text",required:false},
  {id:"ch_comm_obs",label:"Commentaire",type:"textarea",required:false},
  {id:"ch_tech_fin",label:"Technicien clôture",type:"technicien",required:false},
];
const ETAPES_CHANTIER=["Informations générales","Identification équipement","Matériel","Manutention & Observations"];
const MATERIEL_CHANTIER=[{id:"ch_materiel",label:"Utilisé / à renouveler / à ne pas renouveler / à commander",type:"materiel_liste",required:false}];
function champsChantierPourType(type){return appliquerConfig(champsChantierPourTypeBase(type),"ch:"+(TYPES_CHANTIER.includes(type)?type:"Autre"));}
function champsChantierPourTypeBase(type){
  return avecObservationsChantier({
    "Informations générales":INFOS_CHANTIER_COMMUN,
    "Identification équipement":IDENTIFICATION_CHANTIER_PAR_TYPE[type]||IDENTIFICATION_CHANTIER_PAR_TYPE["Autre"],
    "Matériel":MATERIEL_CHANTIER,
    "Manutention & Observations":OBSERVATIONS_CHANTIER_COMMUN,
  });
}

function PageChantier({techs,clients,onAddClient,categories,sessionTech,onOuvrirAtelier,onMaterielMaj}){
  const [view,setView]=React.useState("liste"); // liste | choix | fiche
  const [ficheOuverte,setFicheOuverte]=React.useState(null);
  const [typeChoisi,setTypeChoisi]=React.useState("Moteur");
  const [seedV,setSeedV]=React.useState(null);
  const [fiches2,setFiches2]=React.useState([]);
  const [loading,setLoading]=React.useState(true);

  function charger(){
    db.get("fiches_chantier","?order=created_at.desc").then(function(d){
      if(Array.isArray(d))setFiches2(d);
      setLoading(false);
    }).catch(function(){setLoading(false);});
  }
  React.useEffect(charger,[]);

  // Dupliquer : reprend seulement les informations générales (client, N° DE, lieu, contact, type de travaux, techniciens)
  async function dupliquer(f){
    const rows=await db.get("fiches_chantier_valeurs","?fiche_id=eq."+f.id+"&champ_id=in.(ch_de,ch_client,ch_adresse,ch_contact,ch_tel,ch_mail,ch_type_travaux,ch_tech)");
    const seed={};
    if(Array.isArray(rows))rows.forEach(function(r){seed[r.champ_id]=r.valeur;});
    setSeedV(seed);setFicheOuverte(null);setTypeChoisi(f.type_equipement||"Moteur");setView("choix");
  }

  if(view==="fiche"){
    return(<FicheChantier
      fiche={ficheOuverte}
      typeEquipementInit={ficheOuverte&&ficheOuverte.type_equipement?ficheOuverte.type_equipement:typeChoisi}
      seedV={seedV}
      techs={techs}
      clients={clients}
      onAddClient={onAddClient}
      categories={categories}
      sessionTech={sessionTech}
      onOuvrirAtelier={onOuvrirAtelier}
      onMaterielMaj={onMaterielMaj}
      onRetour={function(){setView("liste");charger();}}
      onSaved={function(f){
        setFiches2(function(prev){
          return prev.find(function(x){return x.id===f.id;})?prev.map(function(x){return x.id===f.id?Object.assign({},x,f):x;}):[f].concat(prev);
        });
        setFicheOuverte(f);
      }}
    />);
  }

  if(view==="choix"){
    return(<div style={{padding:16,maxWidth:500,margin:"0 auto"}}>
      <h2 style={{fontSize:18,fontWeight:700,color:COULEUR_CHANTIER,margin:"0 0 16px"}}>{"Type d'équipement"}</h2>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:20}}>
        {TYPES_CHANTIER.map(function(t){
          return(<div key={t} onClick={function(){setTypeChoisi(t);}} style={{border:"1.5px solid "+(typeChoisi===t?COULEUR_CHANTIER:"#E2E6EA"),background:typeChoisi===t?"#E6F4F1":"#fff",borderRadius:10,padding:"18px 10px",textAlign:"center",cursor:"pointer",fontWeight:600,fontSize:13,color:typeChoisi===t?COULEUR_CHANTIER:"#1A1A2E"}}>{t}</div>);
        })}
      </div>
      <div style={{display:"flex",gap:8}}>
        <button onClick={function(){setView("liste");}} style={S.p2}>{"Annuler"}</button>
        <button onClick={function(){setFicheOuverte(null);setView("fiche");}} style={{...S.p1,background:COULEUR_CHANTIER,flex:1,justifyContent:"center"}}>{"Continuer"}</button>
      </div>
    </div>);
  }

  return(<ListeChantier
    fiches={fiches2}
    setFiches={setFiches2}
    loading={loading}
    categories={categories}
    champsPour={champsChantierPourType}
    etapes={ETAPES_CHANTIER}
    onNouvelle={function(){setSeedV(null);setFicheOuverte(null);setTypeChoisi("Moteur");setView("choix");}}
    onOuvrir={function(f){setSeedV(null);setFicheOuverte(f);setView("fiche");}}
    onDupliquer={dupliquer}
  />);
}

function FicheChantier({fiche,typeEquipementInit,seedV,techs,clients,onAddClient,categories,sessionTech,onRetour,onSaved,onOuvrirAtelier,onMaterielMaj}){
  var typeEquipement=fiche&&fiche.type_equipement?fiche.type_equipement:(typeEquipementInit||"Moteur");
  var champsParEtape=champsChantierPourType(typeEquipement);
  var etapes=ETAPES_CHANTIER;
  var largeur=useWidth();
  var [ficheId,setFicheId]=React.useState(fiche?fiche.id:null);
  var [v,setV]=React.useState(function(){return Object.assign({ch_date:today()},seedV||{});});
  var [actif,setActif]=React.useState(0);
  var [validees,setValidees]=React.useState([]);
  var [saving,setSaving]=React.useState(false);
  var [photos,setPhotos]=React.useState([]);
  var [statutChantier,setStatutChantier]=React.useState("En cours");
  var [statutRecuperation,setStatutRecuperation]=React.useState(fiche&&fiche.statut_recuperation?fiche.statut_recuperation:"En attente");
  var [flash,setFlash]=React.useState(null);
  var [infoMat,setInfoMat]=React.useState(null);
  var legendes=useLegendes("fiches_chantier_valeurs",ficheId);
  var [erreur,setErreur]=React.useState(null);

  React.useEffect(function(){
    if(!fiche||!fiche.id)return;
    db.get("fiches_chantier_valeurs","?fiche_id=eq."+fiche.id).then(function(rows){
      if(!Array.isArray(rows))return;
      var obj={};rows.forEach(function(r){obj[r.champ_id]=r.valeur;});
      setV(function(prev){return Object.assign({},prev,sansLegendes(obj));});
    });
    db.get("fiches_chantier_photos","?fiche_id=eq."+fiche.id+"&order=created_at").then(function(p){
      // la base ne garde pas l'étape d'une photo de chantier : on conserve celle connue à l'écran, sinon la photo disparaissait de son étape au premier enregistrement
      if(Array.isArray(p))setPhotos(function(prev){return p.map(function(ph){var deja=prev.find(function(x){return x.storage_path===ph.storage_path;})||{};return Object.assign({etape:deja.etape,categorie_slug:deja.categorie_slug},ph,{url:db.photoUrl(ph.storage_path)});});});
    });
    if(fiche.statut)setStatutChantier(fiche.statut);
    if(fiche.statut_recuperation)setStatutRecuperation(fiche.statut_recuperation);
  },[fiche]);

  var onChange=React.useCallback(function(id,val){
    setV(function(p){var n=Object.assign({},p);n[id]=val;if(id==="ch_client"){var m=String(p.ch_de||"").match(/^D[EV](\d+)$/i);if(m)n.ch_de=prefixeNumero(val)+m[1];}return n;});
  },[]);

  // Renvoie true si tout est enregistré (utilisé avant d'ouvrir la fiche atelier)
  async function sauvegarder(idx2){
    if(saving)return false;
    setSaving(true);setErreur(null);
    var ok=false;
    try{
      var deNorm=normaliserDE(v.ch_de||"",v.ch_client);
      if(deNorm!==(v.ch_de||""))onChange("ch_de",deNorm);
      var fid=ficheId;
      var equipLabel=v.ch_eq_nom||v.ch_eq_ref||typeEquipement;
      var entete={de:deNorm,client:v.ch_client||"",materiel:equipLabel,statut:statutChantier,statut_recuperation:statutRecuperation};
      if(!fid){
        var res=await db.post("fiches_chantier",Object.assign({},entete,{type_equipement:typeEquipement}));
        fid=Array.isArray(res)?res[0]&&res[0].id:res&&res.id;
        if(!fid)throw new Error("Impossible de creer la fiche");
        setFicheId(fid);legendes.rattacher(fid);
        // photos prises avant le premier enregistrement : on les rattache maintenant à la fiche
        for(var pp of photos){
          if(pp.fiche_id)continue;
          try{
            var basePh={fiche_id:fid,categorie_nom:pp.categorie_nom,nom_fichier:pp.nom_fichier,storage_path:pp.storage_path};
            var rPh=await db.post("fiches_chantier_photos",Object.assign({etape:pp.etape,categorie_slug:pp.categorie_slug},basePh));
            if(!(Array.isArray(rPh)&&rPh[0]))await db.post("fiches_chantier_photos",basePh);
          }catch(e){}
        }
        onSaved(Object.assign({id:fid,type_equipement:typeEquipement,created_at:new Date().toISOString()},entete));
      }else{
        await db.patch("fiches_chantier","?id=eq."+fid,entete);
      }
      var vSave=Object.assign({},v,{ch_de:deNorm});
      var champsAEnregistrer=Object.keys(vSave).filter(function(k){return vSave[k]!==undefined&&vSave[k]!=="";});
      if(champsAEnregistrer.length>0){
        var rows=champsAEnregistrer.map(function(k){return {fiche_id:fid,champ_id:k,valeur:String(vSave[k])};});
        await db.upsert("fiches_chantier_valeurs",rows,"fiche_id,champ_id");
      }
      // matériel "à renouveler" / "à commander" -> onglet Matériel
      var sync=await synchroniserMaterielChantier({ficheId:fid,de:deNorm,client:v.ch_client||"",lieu:v.ch_eq_nom||"",tech:sessionTech||(v.ch_tech||"").split(",")[0].trim(),lignes:lireMateriel(vSave.ch_materiel)});
      if(sync.ok&&(sync.crees||sync.maj||sync.retirees)&&onMaterielMaj)onMaterielMaj();
      setInfoMat(sync.crees?"✓ "+sync.crees+" ligne"+(sync.crees>1?"s":"")+" envoyée"+(sync.crees>1?"s":"")+" dans Matériel":null);
      if(!sync.ok&&sync.raison!=="absente")setErreur("Fiche enregistrée, mais l'envoi du matériel dans l'onglet Matériel n'a pas abouti (connexion ?). Enregistrez de nouveau pour réessayer.");
      if(idx2!==undefined){
        var nv=validees.slice();
        if(!nv.includes(idx2))nv.push(idx2);
        setValidees(nv);
        setActif(Math.min(idx2+1,etapes.length-1));
      }
      setFlash("ok");setTimeout(function(){setFlash(null);},3500);
      ok=true;
    }catch(e){setErreur(e.message||"Erreur");}
    setSaving(false);
    return ok;
  }

  async function ouvrirAtelier(seed,type){
    var ok=await sauvegarder(undefined);
    if(ok&&onOuvrirAtelier)onOuvrirAtelier(seed,type);
  }

  async function toggleRecuperation(){
    if(!ficheId)return;
    var nouveau=statutRecuperation==="Récupéré"?"En attente":"Récupéré";
    setStatutRecuperation(nouveau);
    try{await db.patch("fiches_chantier","?id=eq."+ficheId,{statut_recuperation:nouveau});}catch(e){}
  }

  function docHtml(){
    return htmlChantier({v:Object.assign({},v,{ch_de:normaliserDE(v.ch_de||"",v.ch_client)}),fiche:{type_equipement:typeEquipement},photos:photos,champsPour:champsChantierPourType,etapes:etapes,type:typeEquipement});
  }
  function imprimer(){lancerImpression(docHtml());}
  function apercu(){afficherApercu(docHtml(),"fiche_chantier",COULEUR_CHANTIER);}

  // Un champ (même rendu qu'avant) ; les champs d'un même groupe sont posés côte à côte, comme sur la fiche atelier.
  function rendreChamp(c){
    var val=v[c.id]||"";
    var ctrl=null;
    if(c.type==="date")ctrl=<input type="date" value={val} onChange={function(e){onChange(c.id,e.target.value);}} style={S.inp}/>;
    else if(c.type==="select")ctrl=(<select value={val} onChange={function(e){onChange(c.id,e.target.value);}} style={S.sel}>
      <option value="">{"Sélectionner"}</option>
      {c.options.map(function(o){return <option key={o} value={o}>{o}</option>;})}
    </select>);
    else if(c.type==="textarea")ctrl=(<div style={{display:"flex",gap:6,alignItems:"flex-start"}}><textarea value={val} onChange={function(e){onChange(c.id,e.target.value);}} style={{...S.inp,height:80,resize:"vertical",flex:1}}/><BoutonDictee onTexte={function(txt){onChange(c.id,appendTexte(val,txt));}}/></div>);
    else if(c.type==="technicien")ctrl=<ChampTechnicien valeur={val} onChange={function(nv){onChange(c.id,nv);}} techs={techs}/>;
    else if(c.type==="techniciens_multi")ctrl=<ChampTechniciensMultiples valeur={val} onChange={function(nv){onChange(c.id,nv);}} techs={techs}/>;
    else if(c.type==="contact")ctrl=<ChampContact valeur={val} onChange={onChange} champ={c} v={v}/>;
    else if(c.type==="client")ctrl=<ChampClient valeur={val} onChange={function(nv){onChange(c.id,nv);}} clients={clients} onAddClient={onAddClient}/>;
    else if(c.type==="marque")ctrl=<ChampMarque valeur={val} onChange={function(nv){onChange(c.id,nv);}} marques={c.marques}/>;
    else if(c.type==="tags")ctrl=<ChampTags valeur={val} onChange={function(nv){onChange(c.id,nv);}} options={c.options}/>;
    else if(c.type==="materiel_liste")ctrl=<ChampMaterielChantier valeur={val} onChange={function(nv){onChange(c.id,nv);}}/>;
    else if(c.type==="case_atelier")ctrl=<CaseEntretienAtelier valeur={val} onChange={function(nv){onChange(c.id,nv);}} v={v} type={typeEquipement} onOuvrir={ouvrirAtelier}/>;
    else if(c.type==="number"||c.type==="mesure"){var alerte=messageSeuil(c,val);ctrl=(<div><div style={{display:"flex",alignItems:"center",gap:6}}><input type="number" value={val} onChange={function(e){onChange(c.id,e.target.value);}} style={alerte?{...S.inpErr,flex:1}:{...S.inp,flex:1}} placeholder="—"/>{c.unite&&<span style={{fontSize:12,color:"#6B7280",whiteSpace:"nowrap"}}>{c.unite}</span>}</div>{alerte&&<div style={S.alert} role="alert">{"⚠ "+alerte}</div>}</div>);}
    else ctrl=<input type="text" value={val} onChange={function(e){onChange(c.id,e.target.value);}} onBlur={c.id==="ch_de"?function(){var n=normaliserDE(val,v.ch_client);if(n!==val)onChange(c.id,n);}:undefined} style={S.inp}/>;
    return(<div key={c.id} style={{marginBottom:12,minWidth:0}}>
      {c.type!=="case_atelier"&&<label style={{fontSize:11,fontWeight:600,color:"#6B7280",display:"block",marginBottom:4}}>{c.id==="ch_de"?c.label.replace(/\bDE\b/,prefixeNumero(v.ch_client)):c.label}{c.required?" *":""}</label>}
      {ctrl}
    </div>);
  }
  function rendreChamps(champs){
    // ordinateur (≥ 1000 px) : même trame que la fiche atelier (cases de même largeur, groupes sur la même ligne, champs larges sur toute la ligne)
    if(largeur>=1000){
      var cols=largeur>=1500?4:2;
      var sansCondition=champs.map(function(c){return c.condition?Object.assign({},c,{condition:undefined}):c;});
      return [<div key="grille-large" style={{display:"grid",gridTemplateColumns:"repeat("+cols+",minmax(0,1fr))",columnGap:24,alignItems:"start"}}>{trameFiche(sansCondition,v,cols,rendreChamp).cases}</div>];
    }
    var rendus=[];var vus={};
    champs.forEach(function(c){
      if(vus[c.id])return;
      if(c.groupe){
        var grp=champs.filter(function(cc){return cc.groupe===c.groupe;});
        grp.forEach(function(cc){vus[cc.id]=true;});
        rendus.push(<div key={"g_"+c.groupe} style={{display:"grid",gridTemplateColumns:"repeat("+grilleCols(grp.length,largeur)+",1fr)",gap:8}}>{grp.map(rendreChamp)}</div>);
      }else{vus[c.id]=true;rendus.push(rendreChamp(c));}
    });
    return rendus;
  }

  var prog=Math.round((validees.length/etapes.length)*100);
  var deAff=normaliserDE(v.ch_de||"",v.ch_client);
  var cheminBase=(v.ch_client||"client").replace(/[^a-z0-9]/gi,"_")+"/"+(deAff||"de")+"/"+typeEquipement.replace(/[^a-z0-9]/gi,"_");

  return(<LegendesCtx.Provider value={legendes}><div style={{paddingBottom:80}}>
    <div style={{background:COULEUR_CHANTIER,color:"#fff",padding:largeur<600?"8px 12px":"10px 16px",position:"sticky",top:largeur<SEUIL_BARRE?52:56,zIndex:90}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:8}}>
        <div style={{minWidth:0,flex:largeur<600?"1 1 100%":"0 1 auto"}}>
          <p style={{margin:0,fontSize:12,fontWeight:700,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:largeur<600?"nowrap":"normal"}}>{(v.ch_client||"Client")+" / "+(deAff||"DE")+" / "+(v.ch_eq_nom||typeEquipement)}</p>
          <p style={{margin:0,fontSize:10,opacity:0.8}}>{"Fiche Chantier · "+typeEquipement}</p>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
          {largeur>=600&&<div style={{background:"rgba(255,255,255,0.2)",borderRadius:20,height:6,width:80}}>
            <div style={{background:"#A7F3D0",borderRadius:20,height:6,width:prog+"%",transition:"width 0.3s"}}/>
          </div>}
          <span style={{fontSize:11,opacity:0.85}}>{prog+"%"}</span>
          {ficheId&&<button onClick={toggleRecuperation} style={{...S.p2,fontSize:11,padding:"4px 10px",background:statutRecuperation==="Récupéré"?"#22863A":"#FFF8E1",color:statutRecuperation==="Récupéré"?"#fff":"#8A4B00",border:"none"}}>{statutRecuperation==="Récupéré"?(largeur<600?"✅":"✅ Récupéré"):(largeur<600?"⏳":"⏳ En attente")}</button>}
          <button style={{...S.p2,fontSize:11,padding:"4px 10px"}} onClick={apercu} title="Aperçu">{"👁"}</button>
          <button style={{...S.p2,fontSize:11,padding:"4px 10px"}} onClick={imprimer} title="Imprimer / PDF">{"📄"}</button>
          <button style={{...S.p2,fontSize:11,padding:"4px 10px"}} onClick={onRetour}>{"Liste"}</button>
        </div>
      </div>
    </div>
    <div style={{padding:"16px 16px 0"}}>
      {flash==="ok"&&<div style={{...S.ok,marginBottom:12}}>{"Enregistré !"+(infoMat?"  "+infoMat:"")}</div>}
      {erreur&&<div style={{...S.alert,marginBottom:12}}>{erreur}</div>}
      {etapes.map(function(nom,i){
        var estAct=i===actif;
        var estVal=validees.includes(i);
        var estLock=i>actif&&!estVal&&!ficheId;
        var champs=champsParEtape[nom]||[];
        if(estLock)return(<div key={nom} style={{...S.cLock,marginBottom:10}}>
          <div style={{display:"flex",alignItems:"center",gap:10,padding:"12px 16px"}}>
            <span>{"🔒"}</span><span style={{fontSize:14,color:"#9CA3AF"}}>{(i+1)+". "+nom}</span>
          </div>
        </div>);
        return(<div key={nom} style={{...S.card,padding:0,border:"1.5px solid "+(estVal?"#22863A":estAct?COULEUR_CHANTIER:"#E2E6EA"),marginBottom:12}}>
          <div style={{display:"flex",alignItems:"center",gap:10,padding:"12px 16px",cursor:"pointer",background:estVal?"#F0FFF4":estAct?"#fff":"#F8F9FA",borderRadius:"10px 10px 0 0"}} onClick={function(){setActif(i);}}>
            <span style={{fontSize:18}}>{estVal?"✅":estAct?"✏️":"○"}</span>
            <span style={{fontSize:14,fontWeight:700}}>{(i+1)+". "+nom}</span>
            <span style={{fontSize:13,color:"#9CA3AF",marginLeft:"auto"}}>{"▼"}</span>
          </div>
          {(estAct||estVal)&&<div style={{padding:"14px 16px"}}>
            {rendreChamps(champs)}
            <SectionPhotos ficheId={ficheId} cheminBase={cheminBase} etape={nom} categories={categories} photos={photos} onPhotoAdded={function(p){setPhotos(function(prev){return prev.concat([p]);});legendes.demander(p);}} onPhotoRemoved={function(p){setPhotos(function(prev){return prev.filter(function(x){return x!==p;});});}} tablePhotos="fiches_chantier_photos"/>
            <div style={{display:"flex",gap:8,marginTop:14}}>
              <button onClick={function(){sauvegarder(undefined);}} disabled={saving} style={{...S.p2,fontSize:13,padding:"9px 16px",flexShrink:0}}>{saving?"...":"Enregistrer"}</button>
              <button onClick={function(){sauvegarder(i);}} disabled={saving} style={{...S.p1,background:COULEUR_CHANTIER,fontSize:13,padding:"9px 16px",flex:1,justifyContent:"center"}}>{saving?"...":"Valider et continuer"}</button>
            </div>
          </div>}
        </div>);
      })}
      <PhotosDeLaFiche photos={photos} ficheId={ficheId} onPhotoRemoved={function(p){setPhotos(function(prev){return prev.filter(function(x){return x!==p;});});}}/>
    </div>
  </div>
  <FenetreLegende L={legendes} Dictee={BoutonDictee}/>
  </LegendesCtx.Provider>);
}


// Exposer les définitions pour pdfUtils
if(typeof window!=="undefined"){
  window.__CHAMPS=CHAMPS;
  window.__CHAMPS_AUTRE=CHAMPS_AUTRE;
  window.__CHAMPS_POMPE=CHAMPS_POMPE;
  window.__ETAPES=ETAPES;
  window.__ETAPES_POMPE=ETAPES_POMPE;
  window.__champsPour=(type,v)=>champsPourFiche(type||((v&&v.type_materiel_libre)?"Autre":"Moteur"),v);
  window.__etapesPour=(type,v)=>{const t=type||((v&&v.type_materiel_libre)?"Autre":"Moteur");return insererEtapeSuiviDevis(etapesPourType(t,v||{}),v||{},t);};
}

// ─── SUIVI DE COMMANDES FOURNISSEURS (module indépendant, localStorage) ──
const COMMANDES_KEY="pmv_commandes_fournisseurs";
const MODELES_KEY="pmv_commandes_modeles";
const SIGNATURE_RELANCE=`PERROCHE Thibaud
agence@pmvservices.fr
Tel : 09.67.37.27.24

Sarl PMV Services
Site d'activités de la choisille
7 rue des entrepreneurs
37390 La Membrolle sur Choisille

http://www.pmvservices.fr/

Ventes et réparations de moteurs électriques, ventilation, motoréducteurs, pompes et variateurs
Adoptez l'éco-attitude : n'imprimez cet e-mail que si nécessaire

Notre nouvel engagement pour toujours plus de qualité :
Respecter la norme 60034-1 , Norme dédiée à la réparation des machines électrique tournantes, respect des caractéristiques assignées et de fonctionnement.
Et toujours : un grand stock de moteur ABB, (B3. B5, B35 et B14 en 4 et 2 pôles) disponible en atelier de 0.37 kW à 37 kW`;
const MODELE_DELAI_DEPASSE_DEFAUT=`Ref Chantier : {chantier}

Bonjour
Sauf erreur de notre part, nous sommes toujours en attente de votre commande n° {commande}, initialement prévue le {delai}.

Je reste à votre disposition pour tous compléments d'informations
Cordialement`;
const MODELE_PAS_DE_DELAI_DEFAUT=`Ref Chantier : {chantier}

Bonjour
Sauf erreur de notre part, nous n'avons pas encore reçu de délai de livraison pour notre commande n° {commande} ({fournitures}), passée le {dateCommande}. Pourriez-vous nous communiquer une date prévisionnelle ?

Je reste à votre disposition pour tous compléments d'informations
Cordialement`;

function chargerCommandes(){try{return JSON.parse(localStorage.getItem(COMMANDES_KEY)||"[]");}catch(e){return[];}}
function sauverCommandes(arr){try{localStorage.setItem(COMMANDES_KEY,JSON.stringify(arr));}catch(e){}}
function chargerModeles(){
  try{
    const s=JSON.parse(localStorage.getItem(MODELES_KEY)||"null");
    if(s&&s.delaiDepasse&&s.pasDeDelai)return s;
  }catch(e){}
  return {delaiDepasse:MODELE_DELAI_DEPASSE_DEFAUT,pasDeDelai:MODELE_PAS_DE_DELAI_DEFAUT};
}
function sauverModeles(obj){try{localStorage.setItem(MODELES_KEY,JSON.stringify(obj));}catch(e){}}

// ── Suivi des commandes fournisseurs : stockage partagé (Supabase), visible sur tous les appareils ──
async function chargerModelesCloud(){
  try{
    const rows=await db.get("commandes_modeles","?id=eq.default");
    if(Array.isArray(rows)&&rows[0]&&rows[0].delai_depasse&&rows[0].pas_de_delai){
      return {delaiDepasse:rows[0].delai_depasse,pasDeDelai:rows[0].pas_de_delai};
    }
  }catch(e){}
  return {delaiDepasse:MODELE_DELAI_DEPASSE_DEFAUT,pasDeDelai:MODELE_PAS_DE_DELAI_DEFAUT};
}
async function sauverModelesCloud(obj){
  try{await db.upsert("commandes_modeles",{id:"default",delai_depasse:obj.delaiDepasse,pas_de_delai:obj.pasDeDelai},"id");}catch(e){}
}
async function chargerFournisseursCloud(){
  try{
    const rows=await db.get("fournisseurs_commandes","?order=nom");
    if(Array.isArray(rows)&&rows.length)return rows.map(r=>r.nom);
  }catch(e){}
  return [];
}
async function ajouterFournisseurCloud(nom){
  try{await db.post("fournisseurs_commandes",{nom});}catch(e){}
}

function commandeToRow(c){
  return {
    id:c.id,
    fournisseur:c.fournisseur||"",
    numero_commande:c.numeroCommande||"",
    numero_chantier:c.numeroChantier||"",
    type_commande:c.typeCommande||"Fourniture seule",
    type_fournitures:c.typeFournitures||"",
    montant_ht:c.montantHT||"",
    date_commande:c.dateCommande||"",
    delai_livraison:c.delaiLivraison||"",
    livraison_client:c.livraisonClient||"Non",
    recue:!!c.recue,
    date_reception:c.dateReception||"",
    ar_url:c.arUrl||null,
    nom_fichier_source:c.nomFichierSource||"",
    brouillon:!!c.brouillon,
    pieces:c.pieces||[],
  };
}
function rowToCommande(r){
  return {
    id:r.id,
    fournisseur:r.fournisseur||"",
    numeroCommande:r.numero_commande||"",
    numeroChantier:r.numero_chantier||"",
    typeCommande:r.type_commande||"Fourniture seule",
    typeFournitures:r.type_fournitures||"",
    montantHT:r.montant_ht||"",
    dateCommande:r.date_commande||"",
    delaiLivraison:r.delai_livraison||"",
    livraisonClient:r.livraison_client||"Non",
    recue:!!r.recue,
    dateReception:r.date_reception||"",
    arUrl:r.ar_url||null,
    hasAR:!!r.ar_url,
    nomFichierSource:r.nom_fichier_source||"",
    brouillon:!!r.brouillon,
    pieces:Array.isArray(r.pieces)?r.pieces:[],
  };
}
async function chargerCommandesCloud(){
  try{
    const rows=await db.get("commandes_fournisseurs","?order=created_at.desc");
    if(Array.isArray(rows))return rows.map(rowToCommande);
  }catch(e){}
  return [];
}
function pathDeUrlPhoto(url){return (url||"").replace(SUPA_URL+"/storage/v1/object/public/photos/","");}

const MIGRATION_CLOUD_FLAG_KEY="pmv_commandes_migre_cloud";
function migrationCommandesDisponible(){
  try{
    if(localStorage.getItem(MIGRATION_CLOUD_FLAG_KEY)==="1")return false;
    const legacy=JSON.parse(localStorage.getItem(COMMANDES_KEY)||"[]");
    return Array.isArray(legacy)&&legacy.length>0;
  }catch(e){return false;}
}

function fmtDateFr(iso){if(!iso)return "—";const d=new Date(iso+"T00:00:00");if(isNaN(d.getTime()))return "—";return d.toLocaleDateString("fr-FR");}
function fmtMontant(v){const n=parseFloat(v);if(isNaN(n))return "";return n.toLocaleString("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2})+" € HT";}

function statutCommande(cmd){
  if(cmd.recue)return{id:"recue",label:"Reçue",color:"#9CA3AF",bg:"#F5F6F8"};
  const t=new Date();t.setHours(0,0,0,0);
  if(cmd.delaiLivraison){
    const delai=new Date(cmd.delaiLivraison+"T00:00:00");delai.setHours(0,0,0,0);
    const diff=Math.round((t-delai)/86400000);
    if(diff>3)return{id:"retard_fort",label:"Retard "+diff+"j",color:"#D73A49",bg:"#FFF5F5"};
    if(diff>=1)return{id:"retard_leger",label:"Retard "+diff+"j",color:"#CA8A04",bg:"#FFFBEB"};
    return{id:"ok",label:"Dans les temps",color:"#22863A",bg:"#F0FFF4"};
  }else{
    const cmdDate=new Date((cmd.dateCommande||today())+"T00:00:00");cmdDate.setHours(0,0,0,0);
    const diff=Math.round((t-cmdDate)/86400000);
    if(diff>=7)return{id:"sans_delai_urgent",label:"Sans délai ("+diff+"j)",color:"#D73A49",bg:"#FFF5F5"};
    return{id:"sans_delai",label:"En attente de délai",color:"#22863A",bg:"#F0FFF4"};
  }
}

function trierCommandes(liste){
  return [...liste].sort((a,b)=>{
    if(a.delaiLivraison&&b.delaiLivraison)return a.delaiLivraison.localeCompare(b.delaiLivraison);
    if(a.delaiLivraison&&!b.delaiLivraison)return -1;
    if(!a.delaiLivraison&&b.delaiLivraison)return 1;
    return (a.dateCommande||"").localeCompare(b.dateCommande||"");
  });
}

function remplacerJetons(modele,cmd){
  return (modele||"")
    .split("{fournisseur}").join(cmd.fournisseur||"")
    .split("{commande}").join(cmd.numeroCommande||"")
    .split("{chantier}").join(cmd.numeroChantier||"")
    .split("{fournitures}").join(cmd.typeFournitures||"")
    .split("{delai}").join(fmtDateFr(cmd.delaiLivraison))
    .split("{dateCommande}").join(fmtDateFr(cmd.dateCommande));
}

async function copierTexte(texte){
  try{
    await navigator.clipboard.writeText(texte);
    return true;
  }catch(e){
    try{
      const ta=document.createElement("textarea");
      ta.value=texte;ta.style.position="fixed";ta.style.opacity="0";
      document.body.appendChild(ta);ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    }catch(e2){return false;}
  }
}

// AR de commande + pièces jointes (PDF/images) : stockés en IndexedDB (localStorage n'a que ~5-10 Mo, insuffisant pour des fichiers)
const AR_DB_NAME="pmv_commandes_ar_db";
const AR_STORE="ar_pdfs";
const PIECES_STORE="pieces_jointes";
function ouvrirArDb(){
  return new Promise((resolve,reject)=>{
    if(!window.indexedDB){reject(new Error("IndexedDB indisponible"));return;}
    const req=indexedDB.open(AR_DB_NAME,2);
    req.onupgradeneeded=()=>{
      const db=req.result;
      if(!db.objectStoreNames.contains(AR_STORE))db.createObjectStore(AR_STORE);
      if(!db.objectStoreNames.contains(PIECES_STORE))db.createObjectStore(PIECES_STORE);
    };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
async function sauverPieceJointe(id,file){
  const db=await ouvrirArDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(PIECES_STORE,"readwrite");
    tx.objectStore(PIECES_STORE).put(file,id);
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error);
  });
}
async function chargerPieceJointe(id){
  const db=await ouvrirArDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(PIECES_STORE,"readonly");
    const req=tx.objectStore(PIECES_STORE).get(id);
    req.onsuccess=()=>resolve(req.result||null);
    req.onerror=()=>reject(req.error);
  });
}
async function supprimerPieceJointe(id){
  const db=await ouvrirArDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(PIECES_STORE,"readwrite");
    tx.objectStore(PIECES_STORE).delete(id);
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error);
  });
}
async function sauverArPdf(id,file){
  const db=await ouvrirArDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(AR_STORE,"readwrite");
    tx.objectStore(AR_STORE).put(file,id);
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error);
  });
}
async function chargerArPdf(id){
  const db=await ouvrirArDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(AR_STORE,"readonly");
    const req=tx.objectStore(AR_STORE).get(id);
    req.onsuccess=()=>resolve(req.result||null);
    req.onerror=()=>reject(req.error);
  });
}
async function supprimerArPdf(id){
  const db=await ouvrirArDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(AR_STORE,"readwrite");
    tx.objectStore(AR_STORE).delete(id);
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error);
  });
}

// Surveillance du dossier "Commandes" (File System Access API, Chrome/Edge) : le FileSystemDirectoryHandle
// est structured-cloneable et se stocke tel quel en IndexedDB pour être réutilisé d'une session à l'autre.
const DOSSIER_DB_NAME="pmv_commandes_dossier_db";
const DOSSIER_STORE="handles";
function ouvrirDossierDb(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DOSSIER_DB_NAME,1);
    req.onupgradeneeded=()=>{req.result.createObjectStore(DOSSIER_STORE);};
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
async function sauverDossierHandle(handle){
  const db=await ouvrirDossierDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(DOSSIER_STORE,"readwrite");
    tx.objectStore(DOSSIER_STORE).put(handle,"commandes");
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error);
  });
}
async function chargerDossierHandle(){
  try{
    const db=await ouvrirDossierDb();
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction(DOSSIER_STORE,"readonly");
      const req=tx.objectStore(DOSSIER_STORE).get("commandes");
      req.onsuccess=()=>resolve(req.result||null);
      req.onerror=()=>reject(req.error);
    });
  }catch(e){return null;}
}

const FICHIERS_VUS_KEY="pmv_commandes_fichiers_vus";
function chargerFichiersVus(){try{const a=JSON.parse(localStorage.getItem(FICHIERS_VUS_KEY)||"[]");return Array.isArray(a)?a:[];}catch(e){return[];}}
function sauverFichiersVus(set){try{localStorage.setItem(FICHIERS_VUS_KEY,JSON.stringify(Array.from(set).slice(-500)));}catch(e){}}

const JOURNAL_WATCHER_KEY="pmv_commandes_journal_watcher";
function chargerJournalWatcher(){try{const a=JSON.parse(localStorage.getItem(JOURNAL_WATCHER_KEY)||"[]");return Array.isArray(a)?a:[];}catch(e){return[];}}
function sauverJournalWatcher(arr){try{localStorage.setItem(JOURNAL_WATCHER_KEY,JSON.stringify(arr.slice(0,20)));}catch(e){}}

// Lecture automatique des AR de commande (PDF EBP) : extrait fournisseur/chantier/commande/date/fournitures
// pdfjs-dist est chargé à la demande (chunk séparé) pour ne pas alourdir le bundle principal
let _pdfjsLibPromise=null;
function chargerPdfjs(){
  if(!_pdfjsLibPromise){
    _pdfjsLibPromise=Promise.all([
      import(/* webpackChunkName: "pdfjs" */ "pdfjs-dist/legacy/build/pdf"),
      import(/* webpackChunkName: "pdfjs" */ "pdfjs-dist/legacy/build/pdf.worker.entry")
    ]).then(([lib,worker])=>{
      lib.GlobalWorkerOptions.workerSrc=worker.default;
      return lib;
    });
  }
  return _pdfjsLibPromise;
}
async function extraireLignesPdf(file){
  const pdfjsLib=await chargerPdfjs();
  const buf=await file.arrayBuffer();
  const doc=await pdfjsLib.getDocument({data:buf}).promise;
  let lignes=[];
  for(let p=1;p<=doc.numPages;p++){
    const page=await doc.getPage(p);
    const content=await page.getTextContent();
    content.items.forEach(it=>{if(it.str&&it.str.trim())lignes.push(it.str.trim());});
  }
  return lignes;
}
function nettoyerNomFournisseur(ligne){
  const prefixes=[
    "société par actions simplifiée unipersonnelle","société par actions simplifiée","société par actions simpl",
    "société à responsabilité limitée","société anonyme","entreprise individuelle à responsabilité limitée",
    "entreprise individuelle",
    "sasu","sas","sarl","eurl","eirl","sci","snc","sa"
  ];
  let l=(ligne||"").trim();
  const low=l.toLowerCase();
  for(const p of prefixes){
    if(low===p)return "";
    if(low.startsWith(p+" "))return l.slice(p.length).trim();
  }
  return l;
}
function analyserArPdf(lignesBrutes){
  const lignes=lignesBrutes.map(s=>s.trim()).filter(Boolean);
  const texte=lignes.join(" ~ ");
  const res={fournisseur:"",numeroChantier:"",numeroCommande:"",dateCommande:"",typeFournitures:"",montantHT:""};

  const mChantier=texte.match(/N°\s*DE\s*(\d{2,7})/i);
  if(mChantier)res.numeroChantier="DE"+mChantier[1];

  const mCommande=texte.match(/offre de prix\s*N°\s*([A-Za-z0-9]{3,15})/i);
  if(mCommande)res.numeroCommande=mCommande[1].toUpperCase();

  const mDate=texte.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/);
  if(mDate)res.dateCommande=mDate[3]+"-"+mDate[2]+"-"+mDate[1];

  const idxSiret=lignes.findIndex(l=>/siret\s*:/i.test(l));
  if(idxSiret>=0){
    const bloc=[];
    for(let i=idxSiret+1;i<lignes.length&&bloc.length<5;i++){
      bloc.push(lignes[i]);
      if(/^\d{5}\s/.test(lignes[i]))break;
    }
    if(bloc.length)res.fournisseur=nettoyerNomFournisseur(bloc[0]);
  }

  const idxOffrePrix=lignes.findIndex(l=>/offre de prix/i.test(l));
  if(idxOffrePrix>=0){
    let montantTotal=0,montantTrouve=false;
    let i=idxOffrePrix+1;
    while(i<lignes.length){
      const l=lignes[i];
      if(/^(txt\d+|taux|base ht|montant tva)/i.test(l))break;
      if(/^[\d.,\s]+€?$/.test(l)){
        // groupe Qté / P.A. HT / Montant HT / TVA% : on prend la 3e valeur (Montant HT de la ligne)
        const groupe=[];
        while(i<lignes.length&&/^[\d.,\s]+€?$/.test(lignes[i])&&groupe.length<4){groupe.push(lignes[i]);i++;}
        if(groupe.length>=3){
          const m=parseFloat(groupe[2].replace(/[€\s]/g,"").replace(",","."));
          if(!isNaN(m)){montantTotal+=m;montantTrouve=true;}
        }
      }else{
        if(!res.typeFournitures&&/[a-zA-ZÀ-ÿ]/.test(l))res.typeFournitures=l;
        i++;
      }
    }
    if(montantTrouve)res.montantHT=String(Math.round(montantTotal*100)/100);
  }
  return res;
}

// Détection de doublon : une commande avec le même n° (fournisseur) existe déjà dans le suivi
function trouverDoublon(numeroCommande,commandes){
  if(!numeroCommande||!numeroCommande.trim())return null;
  const n=numeroCommande.trim().toLowerCase();
  return commandes.find(c=>c.numeroCommande&&c.numeroCommande.trim().toLowerCase()===n)||null;
}

// Écart entre la date de réception réelle et le délai annoncé par le fournisseur
function ecartReception(c){
  if(!c.dateReception||!c.delaiLivraison)return "";
  const recu=new Date(c.dateReception+"T00:00:00");
  const prevu=new Date(c.delaiLivraison+"T00:00:00");
  const diff=Math.round((recu-prevu)/86400000);
  if(diff>0)return "⚠ "+diff+"j de retard";
  if(diff<0)return "🎉 "+(-diff)+"j d'avance";
  return "✅ à temps";
}

// Résumé pour le badge de nav : commandes actives à surveiller (retard/sans délai) + brouillons à compléter
// Module Commandes mis en stand by : alertes désactivées (badge nav + tableau de bord) sans rien supprimer.
function calculerResumeCommandes(commandes){
  return {retard:0,aCompleter:0};
}

const TYPES_COMMANDE=["Fourniture seule","Atelier","Intervention"];

// Liste des fournisseurs : seedée depuis "Liste fournisseurs.xls", puis enrichie/persistée en local (module indépendant, pas de table Supabase)
const FOURNISSEURS_KEY="pmv_commandes_fournisseurs_liste";
const FOURNISSEURS_INITIAUX=["ABB Division Discrete automation&Motion","ABE","BERTHAULT","AGECOM","DORISE SAS","CITT Informatique de gestion","THERMALU ENTREPRISE SCOP ARL","LE BOBINAGE SABOLIEN BMP Groupe","FLUKE France","MCM LEVAGE","Pleuger Industries","JET","John Crane France SAS","HEINE Resistors GmbH","SECMO","EUROPE QUALITE LOIRE ATALANTIQUE","SONEL","KSB","ART BATI 68","SUEZ RV CENTRE OUEST","WILO FRANCE","FITEX","OUEST ISOL & VENTIL","ELECTRO-TOURS","ACTHYS","BECOT SAS","SULZER ENSIVAL MORET FRANCE","EMILE MAURIN","ATELIER BOBINAGE BLESOIS ETS PINSON","BERNER INDUSTRY SERVICES","REXEL","NORD REDUCTEURS","GOODIES LOIRE VALLEY","MABEO INDUSTRIES","EUROPE QUALITE","DEMOUSSIS INDUSTRIE","QUINCAILLERIE SETIN","CEF - YESSS ELECTRIQUE","TTA - TTA LUBRIFIANTS","SEBA MOTORISATION","PERRON ET GAY","COMMERCIAL OPS","IMI HYDRONIC ENGINEERING FRANCE","SCHUNK CARBON TECHNOLOGY","VIM","MARTIN HEULIN PROLIANS","TAPIS LOGO PRO","3KATORZE","METAL SPES","BAMO","IBERISA","ASTRA POOL","LECHEVALIER","DEMS","CIMAP","FLOWSERVE FRANCE","VIP VERNIS INDUSTRIE PEINTURES","SOFINTHER","LM SYSTEMES","AIR PN","EBARA FRANCE","SOCIETE D'EXPLOITATION DES ANCIENS ETABLISSEMENTS BRANGER","PCM EUROPE","MOTEURS - VENTILATEURS - INDUSTRIE","ENERFLUID SAS","SOTRELI","L'UNIFORM PRO","SCERAM","CIRCOR IMO ALLWEILER","F2A","LHUILLIER","CSI","MICHIGAN","ETS MEUNIER","SPECK POMPES INDUSTRIES","ATLAS COPCO COMPRESSEURS INDUSTRIELS","FRANS BONHOMME","SUMITOMO","2L INFOSERVICES","SNT","WURTH FRANCE","DELTA SERVICE LOCATION","FRANCE AIR","PROMAC","DYMATEC INDUSTRIES","ABAC - MULTIAIR FRANCE","APA 37","ManoMano","RUBIX","SEFI","WEG France"];
function chargerFournisseurs(){
  try{
    const s=JSON.parse(localStorage.getItem(FOURNISSEURS_KEY)||"null");
    if(Array.isArray(s)&&s.length)return s;
  }catch(e){}
  const initiaux=[...FOURNISSEURS_INITIAUX].sort((a,b)=>a.localeCompare(b));
  try{localStorage.setItem(FOURNISSEURS_KEY,JSON.stringify(initiaux));}catch(e){}
  return initiaux;
}
function sauverFournisseurs(arr){try{localStorage.setItem(FOURNISSEURS_KEY,JSON.stringify(arr));}catch(e){}}

function ChampFournisseur({valeur,onChange,fournisseurs,onAddFournisseur}){
  const [q,setQ]=useState(valeur||"");const [ouvert,setOuvert]=useState(false);const [modeAutre,setModeAutre]=useState(false);const ref=useRef(null);
  useEffect(()=>{function close(e){if(ref.current&&!ref.current.contains(e.target))setOuvert(false);}document.addEventListener("mousedown",close);return()=>document.removeEventListener("mousedown",close);},[]);
  const filtres=q.length>0?fournisseurs.filter(f=>f.toLowerCase().includes(q.toLowerCase())):fournisseurs.slice(0,8);
  function select(f){if(f==="Autre"){setModeAutre(true);setQ("");onChange("");}else{setQ(f);onChange(f);setOuvert(false);setModeAutre(false);}}
  function enregistrer(){if(!q.trim())return;onAddFournisseur(q.trim());onChange(q.trim());setModeAutre(false);setOuvert(false);}
  if(modeAutre)return(<div><div style={{display:"flex",gap:8}}><input type="text" value={q} onChange={e=>{setQ(e.target.value);onChange(e.target.value);}} placeholder="Nom du fournisseur..." style={{...S.inp,flex:1}}/><button type="button" onClick={enregistrer} style={{...S.p1,fontSize:12,padding:"6px 12px",whiteSpace:"nowrap"}}>+ Enregistrer</button><button type="button" onClick={()=>{setModeAutre(false);setQ("");}} style={{...S.p2,fontSize:12,padding:"6px 10px"}}>✕</button></div></div>);
  return(<div ref={ref} style={{position:"relative"}}>
    <input type="text" value={q} onChange={e=>{setQ(e.target.value);setOuvert(true);onChange(e.target.value);}} onFocus={()=>setOuvert(true)} placeholder="Tapez pour rechercher..." style={S.inp}/>
    {ouvert&&<div style={{position:"absolute",top:"100%",left:0,right:0,background:"#fff",border:"1.5px solid #D1D5DB",borderRadius:6,boxShadow:"0 4px 16px rgba(0,0,0,0.12)",zIndex:50,maxHeight:200,overflowY:"auto"}}>
      {filtres.map(f=><div key={f} onClick={()=>select(f)} style={{padding:"7px 12px",cursor:"pointer",fontSize:13,borderBottom:"1px solid #F3F4F6"}} onMouseOver={e=>e.currentTarget.style.background="#F5F6F8"} onMouseOut={e=>e.currentTarget.style.background="transparent"}>{f}</div>)}
      <div onClick={()=>select("Autre")} style={{padding:"7px 12px",cursor:"pointer",fontSize:13,color:"#E8720C",fontWeight:600,borderTop:"1px solid #E2E6EA"}}>+ Autre (nouveau fournisseur)</div>
    </div>}
  </div>);
}

function ModalCommande({initial,initialArFile,isEdit,commandes,fournisseurs,onAddFournisseur,onSave,onClose}){
  const [v,setV]=useState(initial||{
    fournisseur:"",numeroCommande:"",numeroChantier:"",typeCommande:"Fourniture seule",
    typeFournitures:"",montantHT:"",dateCommande:today(),delaiLivraison:"",livraisonClient:"Non",recue:false
  });
  const [arFile,setArFile]=useState(initialArFile||null);
  const [removeAr,setRemoveAr]=useState(false);
  const doublon=!isEdit?trouverDoublon(v.numeroCommande,commandes||[]):null;
  function upd(k,val){setV(p=>({...p,[k]:val}));}
  function submit(){
    if(!v.fournisseur.trim()||!v.numeroCommande.trim()){alert("Fournisseur et N° de commande sont obligatoires.");return;}
    onSave(v,arFile,removeAr);
  }
  return(<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300,padding:16}}>
    <div style={{background:"#fff",borderRadius:12,padding:24,width:480,maxWidth:"100%",maxHeight:"90vh",overflowY:"auto"}}>
      <h3 style={{margin:"0 0 16px",fontSize:18,fontWeight:700}}>{isEdit?"Modifier la commande":"Nouvelle commande"}</h3>
      {doublon&&<div style={{background:"#FFF8E1",border:"1px solid #E8720C",borderRadius:6,padding:"8px 12px",marginBottom:14,fontSize:12,color:"#8A4B00"}}>⚠ Une commande n° <strong>{doublon.numeroCommande}</strong> ({doublon.fournisseur}) existe déjà dans le suivi, créée le {fmtDateFr(doublon.dateCommande)}. Vérifiez avant d'enregistrer pour éviter un doublon.</div>}
      <div style={{marginBottom:12}}><label style={S.lbl}>Fournisseur *</label><ChampFournisseur valeur={v.fournisseur} onChange={nv=>upd("fournisseur",nv)} fournisseurs={fournisseurs} onAddFournisseur={onAddFournisseur}/></div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:12}}>
        <div><label style={S.lbl}>N° de commande *</label><input value={v.numeroCommande} onChange={e=>upd("numeroCommande",e.target.value)} style={S.inp}/></div>
        <div><label style={S.lbl}>N° de chantier</label><input value={v.numeroChantier} onChange={e=>upd("numeroChantier",e.target.value)} placeholder="DEXXXX" style={S.inp}/></div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:12}}>
        <div><label style={S.lbl}>Type de commande</label><select value={v.typeCommande} onChange={e=>upd("typeCommande",e.target.value)} style={S.sel}>{TYPES_COMMANDE.map(t=><option key={t}>{t}</option>)}</select></div>
        <div><label style={S.lbl}>Livraison chez le client</label><select value={v.livraisonClient} onChange={e=>upd("livraisonClient",e.target.value)} style={S.sel}><option>Non</option><option>Oui</option></select></div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 140px",gap:10,marginBottom:12}}>
        <div><label style={S.lbl}>Type de fournitures</label><input value={v.typeFournitures} onChange={e=>upd("typeFournitures",e.target.value)} style={S.inp}/></div>
        <div><label style={S.lbl}>Montant HT (€)</label><input type="number" step="0.01" value={v.montantHT||""} onChange={e=>upd("montantHT",e.target.value)} style={S.inp}/></div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:12}}>
        <div><label style={S.lbl}>Date de commande</label><input type="date" value={v.dateCommande} onChange={e=>upd("dateCommande",e.target.value)} style={S.inp}/></div>
        <div><label style={S.lbl}>Délai de livraison prévu</label><input type="date" value={v.delaiLivraison} onChange={e=>upd("delaiLivraison",e.target.value)} style={S.inp}/></div>
      </div>
      <div style={{marginBottom:16}}>
        <label style={S.lbl}>AR de commande (PDF)</label>
        {arFile&&<div style={{fontSize:12,color:"#22863A",marginBottom:6}}>📎 {arFile.name}</div>}
        {v.hasAR&&!removeAr&&!arFile&&<div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6,fontSize:12,color:"#6B7280"}}>📎 Un AR est déjà attaché <button type="button" onClick={()=>setRemoveAr(true)} style={{...S.p2,fontSize:11,padding:"3px 8px",color:"#D73A49",borderColor:"#D73A49"}}>Retirer</button></div>}
        {removeAr&&<div style={{display:"flex",alignItems:"center",gap:8,fontSize:12,color:"#D73A49",marginBottom:6}}>L'AR sera retiré à l'enregistrement. <button type="button" onClick={()=>setRemoveAr(false)} style={{...S.p2,fontSize:11,padding:"3px 8px"}}>Annuler</button></div>}
        <input type="file" accept="application/pdf" onChange={e=>{setArFile(e.target.files[0]||null);setRemoveAr(false);}} style={S.inp}/>
      </div>
      <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}>
        <button onClick={onClose} style={S.p2}>Annuler</button>
        <button onClick={submit} style={S.p1}>Enregistrer</button>
      </div>
    </div>
  </div>);
}

function ModalModeles({modeles,onSave,onClose}){
  const [m,setM]=useState(modeles);
  return(<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300,padding:16}}>
    <div style={{background:"#fff",borderRadius:12,padding:24,width:600,maxWidth:"100%",maxHeight:"90vh",overflowY:"auto"}}>
      <h3 style={{margin:"0 0 16px",fontSize:18,fontWeight:700}}>Modèles de relance</h3>
      <p style={{fontSize:12,color:"#6B7280",margin:"0 0 12px"}}>Jetons disponibles : {"{fournisseur} {commande} {chantier} {fournitures} {delai} {dateCommande}"}</p>
      <div style={{marginBottom:14}}>
        <label style={S.lbl}>Modèle — délai dépassé</label>
        <textarea value={m.delaiDepasse} onChange={e=>setM(p=>({...p,delaiDepasse:e.target.value}))} style={{...S.inp,height:130,fontFamily:"inherit",resize:"vertical"}}/>
      </div>
      <div style={{marginBottom:16}}>
        <label style={S.lbl}>Modèle — pas de délai reçu</label>
        <textarea value={m.pasDeDelai} onChange={e=>setM(p=>({...p,pasDeDelai:e.target.value}))} style={{...S.inp,height:130,fontFamily:"inherit",resize:"vertical"}}/>
      </div>
      <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}>
        <button onClick={onClose} style={S.p2}>Annuler</button>
        <button onClick={()=>onSave(m)} style={S.p1}>Enregistrer</button>
      </div>
    </div>
  </div>);
}

function CarteCommande({c,ficheLiee,onOuvrirFiche,onCopier,onRecue,onEdit,onDelete,onVoirAr,onAjouterPiece,onVoirPiece,onSupprimerPiece,onDragStart,onDragEnd,onTouchStart,onTouchEnd,isDragging,arrangeable=true}){
  const [ouvert,setOuvert]=useState(false);
  const st=statutCommande(c);
  return(<div
    draggable={arrangeable}
    onDragStart={arrangeable?e=>onDragStart(e,c.id):undefined}
    onDragEnd={arrangeable?onDragEnd:undefined}
    onTouchStart={arrangeable?()=>onTouchStart(c.id):undefined}
    onTouchEnd={arrangeable?e=>onTouchEnd(e,c.id):undefined}
    style={{background:isDragging?"#EEF4FF":(c.recue?"#F8F9FA":"#fff"),border:"1px solid "+(isDragging?"#1B4F8A":"#E2E6EA"),borderRadius:8,marginBottom:8,opacity:isDragging?0.6:(c.recue?0.75:1),cursor:arrangeable?"grab":"default",userSelect:"none",transition:"opacity .15s,border-color .15s"}}>
    <div style={{display:"flex",alignItems:"center",gap:6,padding:"8px 10px",cursor:"pointer"}} onClick={()=>setOuvert(!ouvert)}>
      {arrangeable&&<span style={{fontSize:12,color:"#9CA3AF"}}>⠿</span>}
      <span style={{display:"inline-block",width:8,height:8,borderRadius:"50%",background:st.color,flexShrink:0}}/>
      <div style={{flex:1,minWidth:0,overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis"}}>
        <span style={{fontSize:12,fontWeight:700}}>{c.fournisseur||"—"}</span>
        <span style={{fontSize:11,color:"#6B7280",marginLeft:6}}>{c.numeroChantier||("Cmd "+(c.numeroCommande||"—"))}</span>
      </div>
      {(c.hasAR||(c.pieces&&c.pieces.length>0))&&<span style={{fontSize:11}}>📎</span>}
      <span style={{fontSize:11,color:"#9CA3AF"}}>{ouvert?"▲":"▼"}</span>
    </div>
    {ouvert&&<div style={{padding:"0 10px 10px"}}>
      <div style={{marginBottom:6}}><span style={{display:"inline-block",padding:"2px 9px",borderRadius:20,fontSize:10,fontWeight:700,color:st.color,background:st.bg}}>● {st.label}</span></div>
      <div style={{fontSize:11,color:"#1A1A2E",marginBottom:2}}>{c.typeCommande}{(c.typeFournitures||c.montantHT)?" · ":""}{c.typeFournitures&&c.montantHT?c.typeFournitures+" — "+fmtMontant(c.montantHT):(c.typeFournitures||(c.montantHT?fmtMontant(c.montantHT):""))}</div>
      <div style={{fontSize:11,color:"#9CA3AF",marginBottom:8}}>
        Cmd : {fmtDateFr(c.dateCommande)}<br/>
        Délai : {c.delaiLivraison?fmtDateFr(c.delaiLivraison):"non communiqué"}
        {c.recue&&c.dateReception&&<><br/>Reçue le {fmtDateFr(c.dateReception)}{c.delaiLivraison&&" — "+ecartReception(c)}</>}
        {c.livraisonClient==="Oui"&&<><br/>🚚 Livraison chez le client</>}
      </div>
      {ficheLiee&&<button onClick={()=>onOuvrirFiche(ficheLiee)} style={{...S.p2,fontSize:10,padding:"4px 7px",width:"100%",marginBottom:6,color:"#1B4F8A",borderColor:"#1B4F8A"}}>🔗 Voir la fiche {ficheLiee.client?"— "+ficheLiee.client:""}</button>}
      <div style={{marginBottom:8}}>
        <div style={{fontSize:9,fontWeight:700,color:"#9CA3AF",textTransform:"uppercase",letterSpacing:".05em",marginBottom:4}}>Pièces jointes</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
          {(c.pieces||[]).map(p=><span key={p.id} style={{display:"inline-flex",alignItems:"center",gap:4,background:"#F1F3F5",borderRadius:14,padding:"3px 8px",fontSize:10}}>
            <span onClick={()=>onVoirPiece(p.url)} style={{cursor:"pointer",color:"#1B4F8A"}} title={p.nom}>📎 {p.nom.length>18?p.nom.slice(0,16)+"…":p.nom}</span>
            <span onClick={()=>onSupprimerPiece(c.id,p.id)} style={{cursor:"pointer",color:"#D73A49",fontWeight:700}}>✕</span>
          </span>)}
          <button onClick={()=>onAjouterPiece(c.id)} style={{...S.p2,fontSize:10,padding:"3px 8px"}}>+ 📎 Ajouter</button>
        </div>
      </div>
      <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
        {!c.recue&&<button onClick={()=>onCopier(c)} style={{...S.p2,fontSize:10,padding:"4px 7px"}}>✉ Relance</button>}
        {c.hasAR&&<button onClick={()=>onVoirAr(c.arUrl)} style={{...S.p2,fontSize:10,padding:"4px 7px"}}>📄 AR</button>}
        <label style={{display:"flex",alignItems:"center",gap:3,fontSize:10,color:"#6B7280",cursor:"pointer"}}><input type="checkbox" checked={!!c.recue} onChange={e=>onRecue(c.id,e.target.checked)}/> Reçue</label>
        <button onClick={()=>onEdit(c)} style={{...S.p2,fontSize:10,padding:"4px 7px"}}>✏️</button>
        <button onClick={()=>onDelete(c.id)} style={{...S.p2,fontSize:10,padding:"4px 7px",color:"#D73A49",borderColor:"#D73A49"}}>🗑</button>
      </div>
    </div>}
  </div>);
}

const COULEUR_TYPE={"Fourniture seule":"#1B4F8A","Atelier":"#22863A","Intervention":"#E8720C"};

function StatsCommandes({commandes}){
  const [periode,setPeriode]=useState("total");

  function filtrerParPeriode(liste){
    if(periode==="total")return liste;
    const now=new Date();
    const mois=periode==="6mois"?6:12;
    const limite=new Date(now.getFullYear(),now.getMonth()-mois,now.getDate());
    return liste.filter(c=>c.dateCommande&&new Date(c.dateCommande)>=limite);
  }

  const toutes=commandes.filter(c=>!c.brouillon);
  const commandesFilt=filtrerParPeriode(toutes);
  const total=commandesFilt.length;
  const montantTotal=commandesFilt.reduce((s,c)=>s+(parseFloat(c.montantHT)||0),0);

  const parType={};TYPES_COMMANDE.forEach(t=>{parType[t]=commandesFilt.filter(c=>c.typeCommande===t).length;});

  const parFournisseur={};
  commandesFilt.forEach(c=>{
    const f=c.fournisseur||"—";
    if(!parFournisseur[f])parFournisseur[f]={n:0,montant:0};
    parFournisseur[f].n++;
    parFournisseur[f].montant+=parseFloat(c.montantHT)||0;
  });
  const fournisseurList=Object.entries(parFournisseur).sort((a,b)=>b[1].n-a[1].n).slice(0,8);
  const maxFournisseur=fournisseurList[0]?.[1].n||1;

  const parMois={};
  const now2=new Date();
  for(let i=5;i>=0;i--){
    const d=new Date(now2.getFullYear(),now2.getMonth()-i,1);
    const k=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
    parMois[k]=0;
  }
  toutes.forEach(c=>{
    if(c.dateCommande){
      const d=new Date(c.dateCommande+"T00:00:00");
      const k=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
      if(parMois[k]!==undefined)parMois[k]++;
    }
  });
  const moisData=Object.entries(parMois);
  const maxMois=Math.max(...moisData.map(m=>m[1]),1);

  const recuesAvecDelai=commandesFilt.filter(c=>c.recue&&c.dateReception&&c.delaiLivraison);
  const aTemps=recuesAvecDelai.filter(c=>new Date(c.dateReception+"T00:00:00")<=new Date(c.delaiLivraison+"T00:00:00")).length;
  const tauxATemps=recuesAvecDelai.length>0?Math.round((aTemps/recuesAvecDelai.length)*100):null;

  const card=(titre,valeur,detail,color="#1B4F8A")=>(
    <div style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",padding:"14px 16px"}}>
      <div style={{fontSize:11,color:"#6B7280",marginBottom:4,fontWeight:500}}>{titre}</div>
      <div style={{fontSize:24,fontWeight:700,color,lineHeight:1.2}}>{valeur}</div>
      {detail&&<div style={{fontSize:11,color:"#9CA3AF",marginTop:4}}>{detail}</div>}
    </div>
  );

  return(<div>
    <div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",marginBottom:16,flexWrap:"wrap",gap:10}}>
      <div style={{display:"flex",gap:6}}>
        {[["6mois","6 derniers mois"],["annee","Dernière année"],["total","Total"]].map(([v,l])=>(
          <button key={v} onClick={()=>setPeriode(v)} style={{padding:"6px 14px",borderRadius:20,border:"1.5px solid "+(periode===v?"#1B4F8A":"#E2E6EA"),background:periode===v?"#1B4F8A":"#fff",color:periode===v?"#fff":"#6B7280",fontSize:12,fontWeight:600,cursor:"pointer"}}>{l}</button>
        ))}
      </div>
    </div>

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:10,marginBottom:20}}>
      {card("Commandes",total,"","#1B4F8A")}
      {card("Montant total HT",fmtMontant(montantTotal)||"0,00 € HT","","#22863A")}
      {card("Fournisseur principal",fournisseurList[0]?fournisseurList[0][0]:"—",fournisseurList[0]?fournisseurList[0][1].n+" commande"+(fournisseurList[0][1].n>1?"s":""):"","#E8720C")}
      {tauxATemps!==null&&card("Livré à temps",tauxATemps+"%","Sur "+recuesAvecDelai.length+" commande"+(recuesAvecDelai.length>1?"s":"")+" reçues","#6B7280")}
    </div>

    <div style={{fontSize:13,fontWeight:700,color:"#1B4F8A",marginBottom:8,paddingBottom:4,borderBottom:"2px solid #EEF4FF"}}>Répartition par type</div>
    <div style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",padding:"14px 16px",marginBottom:20}}>
      {total===0&&<div style={{fontSize:12,color:"#9CA3AF",textAlign:"center",padding:12}}>Aucune donnée</div>}
      {TYPES_COMMANDE.map(t=>{
        const n=parType[t]||0;
        const pct=total>0?Math.round((n/total)*100):0;
        return(<div key={t} style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
          <span style={{fontSize:12,fontWeight:600,color:COULEUR_TYPE[t],width:120,flexShrink:0}}>{t}</span>
          <div style={{flex:1,background:"#F5F6F8",borderRadius:20,height:8,overflow:"hidden"}}>
            <div style={{height:8,borderRadius:20,background:COULEUR_TYPE[t],width:pct+"%",transition:"width .4s"}}/>
          </div>
          <span style={{fontSize:12,fontWeight:700,color:"#1A1A2E",width:30,textAlign:"right"}}>{n}</span>
          <span style={{fontSize:11,color:"#9CA3AF",width:32}}>{pct}%</span>
        </div>);
      })}
    </div>

    <div style={{fontSize:13,fontWeight:700,color:"#1B4F8A",marginBottom:8,paddingBottom:4,borderBottom:"2px solid #EEF4FF"}}>Commandes — 6 derniers mois</div>
    <div style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",padding:"14px 16px",marginBottom:20}}>
      <div style={{display:"flex",alignItems:"flex-end",gap:8,height:80}}>
        {moisData.map(([k,n])=>{
          const h=maxMois>0?Math.round((n/maxMois)*64):0;
          const [y,m]=k.split("-");
          const nom=["Jan","Fév","Mar","Avr","Mai","Jun","Jul","Aoû","Sep","Oct","Nov","Déc"][parseInt(m)-1];
          return(<div key={k} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
            <span style={{fontSize:10,fontWeight:700,color:"#1B4F8A"}}>{n||""}</span>
            <div style={{width:"100%",background:"#EEF4FF",borderRadius:"4px 4px 0 0",height:h+4,minHeight:4,transition:"height .4s"}}/>
            <span style={{fontSize:9,color:"#9CA3AF"}}>{nom}</span>
          </div>);
        })}
      </div>
    </div>

    <div style={{fontSize:13,fontWeight:700,color:"#1B4F8A",marginBottom:8,paddingBottom:4,borderBottom:"2px solid #EEF4FF"}}>Par fournisseur</div>
    <div style={{background:"#fff",borderRadius:10,border:"1px solid #E2E6EA",padding:"12px 16px"}}>
      {fournisseurList.length===0&&<div style={{fontSize:12,color:"#9CA3AF",textAlign:"center",padding:12}}>Aucune donnée</div>}
      {fournisseurList.map(([f,d])=>(
        <div key={f} style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
          <span style={{fontSize:12,fontWeight:600,color:"#1A1A2E",width:140,flexShrink:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}} title={f}>{f}</span>
          <div style={{flex:1,background:"#F5F6F8",borderRadius:20,height:6,overflow:"hidden"}}>
            <div style={{height:6,borderRadius:20,background:"#1B4F8A",width:Math.round((d.n/maxFournisseur)*100)+"%"}}/>
          </div>
          <span style={{fontSize:12,fontWeight:700,color:"#1A1A2E",width:20,textAlign:"right"}}>{d.n}</span>
          <span style={{fontSize:11,color:"#9CA3AF",width:80,textAlign:"right"}}>{fmtMontant(d.montant)}</span>
        </div>
      ))}
    </div>
  </div>);
}

function PageCommandes({fiches,onOuvrirFiche,onResume,demandesMat,vueInitiale,onVueConsommee,onDemandeMateriel}){
  const [commandes,setCommandes]=useState([]);
  const [modeles,setModeles]=useState({delaiDepasse:MODELE_DELAI_DEPASSE_DEFAUT,pasDeDelai:MODELE_PAS_DE_DELAI_DEFAUT});
  const [fournisseurs,setFournisseurs]=useState([]);
  const [chargement,setChargement]=useState(true);
  const [migrationDispo,setMigrationDispo]=useState(()=>migrationCommandesDisponible());
  const [migrationEnCours,setMigrationEnCours]=useState(false);
  const [vue,setVue]=useState(()=>vueInitiale||"actives"); // materiel | actives | recues | stats
  useEffect(()=>{if(vueInitiale&&onVueConsommee)onVueConsommee();},[]);
  const nbMateriel=demandesMat?demandesMat.demandes.length:0;
  const [recherche,setRecherche]=useState("");
  const [dragId,setDragId]=useState(null);
  const [dragOverType,setDragOverType]=useState(null);
  const [modalCommande,setModalCommande]=useState(null);
  const [modalArFile,setModalArFile]=useState(null);
  const [modalModeles,setModalModeles]=useState(false);
  const [flash,setFlash]=useState(null);
  const [confirmSuppr,setConfirmSuppr]=useState(null);
  const [chargementAr,setChargementAr]=useState(false);
  const fileInputArRef=useRef(null);
  const [pieceCibleId,setPieceCibleId]=useState(null);
  const fileInputPieceRef=useRef(null);
  const [dernierSupprime,setDernierSupprime]=useState(null);
  const timeoutSuppressionRef=useRef(null);

  const [dossierEtat,setDossierEtat]=useState("verification"); // verification | indisponible | non_lie | besoin_permission | actif
  const [journal,setJournal]=useState(()=>chargerJournalWatcher());
  const [journalOuvert,setJournalOuvert]=useState(false);
  const dossierHandleRef=useRef(null);
  const fichiersVusRef=useRef(new Set(chargerFichiersVus()));
  const commandesRef=useRef(commandes);
  const scanRef=useRef(null);

  useEffect(()=>{
    let annule=false;
    Promise.all([chargerCommandesCloud(),chargerModelesCloud(),chargerFournisseursCloud()]).then(([c,m,f])=>{
      if(annule)return;
      setCommandes(c);setModeles(m);setFournisseurs(f);setChargement(false);
    });
    return()=>{annule=true;};
  },[]);
  useEffect(()=>{commandesRef.current=commandes;},[commandes]);
  useEffect(()=>{if(onResume)onResume(calculerResumeCommandes(commandes));},[commandes]);

  function ajouterJournal(msg){
    setJournal(prev=>{
      const next=[{t:Date.now(),msg},...prev].slice(0,20);
      sauverJournalWatcher(next);
      return next;
    });
  }

  async function traiterNouveauPdf(name,file){
    const id="cmd_"+Date.now()+"_"+Math.random().toString(36).slice(2,8);
    let arUrl=null;
    try{
      const path="commandes/"+id+"/"+name;
      await db.uploadPhoto(path,file);
      arUrl=db.photoUrl(path);
    }catch(e){}
    let d={fournisseur:"",numeroChantier:"",numeroCommande:"",dateCommande:"",typeFournitures:"",montantHT:""};
    let erreurLecture=false;
    try{
      const lignes=await extraireLignesPdf(file);
      d=analyserArPdf(lignes);
    }catch(e){erreurLecture=true;}
    const doublon=trouverDoublon(d.numeroCommande,commandesRef.current);
    if(doublon){
      ajouterJournal("⏭ "+name+" ignoré — doublon de la commande "+doublon.numeroCommande);
      if(arUrl)db.deleteFile(pathDeUrlPhoto(arUrl)).catch(()=>{});
      return;
    }
    const nouvelle={id,fournisseur:d.fournisseur,numeroCommande:d.numeroCommande,numeroChantier:d.numeroChantier,typeCommande:"Fourniture seule",typeFournitures:d.typeFournitures,montantHT:d.montantHT,dateCommande:d.dateCommande||today(),delaiLivraison:"",livraisonClient:"Non",recue:false,hasAR:!!arUrl,arUrl,brouillon:true,nomFichierSource:name,pieces:[]};
    setCommandes(prev=>[...prev,nouvelle]);
    try{await db.post("commandes_fournisseurs",commandeToRow(nouvelle));}catch(e){}
    ajouterJournal(erreurLecture?"⚠ "+name+" : lecture impossible, ajouté en brouillon vide à compléter":"✅ "+name+" → commande à compléter créée"+(d.numeroCommande?" ("+d.numeroCommande+")":""));
  }

  scanRef.current=async function scan(){
    const handle=dossierHandleRef.current;
    if(!handle)return;
    try{
      const entries=[];
      for await(const [name,h] of handle.entries()){
        if(h.kind==="file"&&/\.pdf$/i.test(name))entries.push([name,h]);
      }
      for(const [name,h] of entries){
        const file=await h.getFile();
        const empreinte=name+"|"+file.size+"|"+file.lastModified;
        if(fichiersVusRef.current.has(empreinte))continue;
        fichiersVusRef.current.add(empreinte);
        sauverFichiersVus(fichiersVusRef.current);
        await traiterNouveauPdf(name,file);
      }
    }catch(e){ajouterJournal("⚠ Erreur de lecture du dossier lié : "+e.message);}
  };

  useEffect(()=>{
    if(!("showDirectoryPicker" in window)){setDossierEtat("indisponible");return;}
    let annule=false;
    (async()=>{
      const handle=await chargerDossierHandle();
      if(annule)return;
      if(!handle){setDossierEtat("non_lie");return;}
      dossierHandleRef.current=handle;
      const perm=await handle.queryPermission({mode:"read"}).catch(()=>"denied");
      if(annule)return;
      setDossierEtat(perm==="granted"?"actif":"besoin_permission");
    })();
    return()=>{annule=true;};
  },[]);

  useEffect(()=>{
    if(dossierEtat!=="actif")return;
    let annule=false;
    function tick(){if(!annule&&scanRef.current)scanRef.current();}
    tick();
    const interval=setInterval(tick,25000);
    return()=>{annule=true;clearInterval(interval);};
  },[dossierEtat]);

  async function lierDossier(){
    try{
      const handle=await window.showDirectoryPicker({id:"pmv-commandes",mode:"read"});
      await sauverDossierHandle(handle).catch(()=>{});
      dossierHandleRef.current=handle;
      setDossierEtat("actif");
      setFlash("📁 Dossier lié — surveillance active");
      setTimeout(()=>setFlash(null),3000);
    }catch(e){/* sélection annulée par l'utilisateur */}
  }
  async function autoriserDossier(){
    try{
      const perm=await dossierHandleRef.current.requestPermission({mode:"read"});
      if(perm==="granted")setDossierEtat("actif");
    }catch(e){}
  }

  async function onFichierArChoisi(e){
    const file=e.target.files[0];e.target.value="";
    if(!file)return;
    setChargementAr(true);
    try{
      const lignes=await extraireLignesPdf(file);
      const d=analyserArPdf(lignes);
      setModalArFile(file);
      setModalCommande({
        fournisseur:d.fournisseur,numeroCommande:d.numeroCommande,numeroChantier:d.numeroChantier,
        typeCommande:"Fourniture seule",typeFournitures:d.typeFournitures,montantHT:d.montantHT,
        dateCommande:d.dateCommande||today(),delaiLivraison:"",livraisonClient:"Non",recue:false
      });
      const trouve=Object.values(d).filter(Boolean).length;
      setFlash(trouve>0?"📄 AR analysé — vérifiez les champs pré-remplis avant d'enregistrer":"⚠ Aucune information reconnue dans ce PDF — remplissez le formulaire manuellement");
      setTimeout(()=>setFlash(null),4000);
    }catch(err){
      setModalArFile(file);
      setModalCommande({});
      setFlash("⚠ Impossible de lire ce PDF (scan sans texte ?) — remplissez le formulaire manuellement");
      setTimeout(()=>setFlash(null),4000);
    }finally{setChargementAr(false);}
  }

  const brouillons=commandes.filter(c=>c.brouillon);
  const totalRecues=commandes.filter(c=>c.recue&&!c.brouillon).length;
  const q=recherche.trim().toLowerCase();
  function matchQ(c){return !q||[c.fournisseur,c.numeroCommande,c.numeroChantier,c.typeFournitures].some(x=>(x||"").toLowerCase().includes(q));}
  const actives=commandes.filter(c=>!c.brouillon&&!c.recue&&matchQ(c));
  const recues=commandes.filter(c=>!c.brouillon&&c.recue&&matchQ(c)).sort((a,b)=>(b.dateReception||"").localeCompare(a.dateReception||""));
  function parType(t){return trierCommandes(actives.filter(c=>c.typeCommande===t));}
  const montantColonne=t=>parType(t).reduce((s,c)=>s+(parseFloat(c.montantHT)||0),0);
  const nbRetard=actives.filter(c=>{const id=statutCommande(c).id;return id==="retard_fort"||id==="retard_leger";}).length;
  const nbSansDelai=actives.filter(c=>statutCommande(c).id==="sans_delai_urgent").length;
  const fichesParDe={};(fiches||[]).forEach(f=>{if(f.de)fichesParDe[f.de.trim().toLowerCase()]=f;});
  function ficheLieePour(c){return c.numeroChantier?fichesParDe[c.numeroChantier.trim().toLowerCase()]||null:null;}

  function changerType(id,type){
    setCommandes(prev=>prev.map(c=>c.id===id?{...c,typeCommande:type}:c));
  }
  function handleDragStart(e,id){setDragId(id);e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",id);}
  function handleDragOver(e,type){e.preventDefault();e.dataTransfer.dropEffect="move";setDragOverType(type);}
  function handleDrop(e,type){e.preventDefault();if(dragId)changerType(dragId,type);setDragId(null);setDragOverType(null);}
  function handleDragEnd(){setDragId(null);setDragOverType(null);}
  function handleTouchStart(id){setDragId(id);}
  function handleTouchEnd(e,id){
    const touch=e.changedTouches[0];
    const el=document.elementFromPoint(touch.clientX,touch.clientY);
    const col=el?.closest("[data-type]");
    if(col){const newType=col.getAttribute("data-type");if(newType)changerType(id,newType);}
    setDragId(null);setDragOverType(null);
  }

  async function ajouter(v,arFile){
    const id="cmd_"+Date.now()+"_"+Math.random().toString(36).slice(2,8);
    let arUrl=null;
    if(arFile){
      try{const path="commandes/"+id+"/"+arFile.name;await db.uploadPhoto(path,arFile);arUrl=db.photoUrl(path);}catch(e){}
    }
    const nouvelle={...v,id,hasAR:!!arUrl,arUrl,pieces:v.pieces||[]};
    setCommandes(prev=>[...prev,nouvelle]);
    setModalCommande(null);
    setFlash("Commande ajoutée");setTimeout(()=>setFlash(null),2000);
    try{await db.post("commandes_fournisseurs",commandeToRow(nouvelle));}catch(e){}
  }
  async function modifier(v,arFile,removeAr){
    let arUrl=v.arUrl||null;
    if(arFile){
      try{const path="commandes/"+v.id+"/"+arFile.name;await db.uploadPhoto(path,arFile);arUrl=db.photoUrl(path);}catch(e){}
    }else if(removeAr){
      arUrl=null;
    }
    const nv={...v,hasAR:!!arUrl,arUrl,brouillon:false};
    setCommandes(prev=>prev.map(c=>c.id===nv.id?nv:c));
    setModalCommande(null);
    setFlash("Commande modifiée");setTimeout(()=>setFlash(null),2000);
    try{await db.patch("commandes_fournisseurs","?id=eq."+nv.id,commandeToRow(nv));}catch(e){}
  }
  function onAddFournisseur(nom){
    setFournisseurs(prev=>{
      if(prev.some(f=>f.toLowerCase()===nom.toLowerCase()))return prev;
      return [...prev,nom].sort((a,b)=>a.localeCompare(b));
    });
    ajouterFournisseurCloud(nom);
  }
  function marquerRecue(id,val){
    const dateReception=val?today():"";
    setCommandes(prev=>prev.map(c=>c.id===id?{...c,recue:val,dateReception}:c));
    db.patch("commandes_fournisseurs","?id=eq."+id,{recue:val,date_reception:dateReception}).catch(()=>{});
  }
  async function purgerFichiers(cmd){
    if(cmd.arUrl){try{await db.deleteFile(pathDeUrlPhoto(cmd.arUrl));}catch(e){}}
    for(const p of cmd.pieces||[]){if(p.url){try{await db.deleteFile(pathDeUrlPhoto(p.url));}catch(e){}}}
  }
  function supprimer(id){
    const cmd=commandes.find(c=>c.id===id);
    if(!cmd)return;
    setCommandes(prev=>prev.filter(c=>c.id!==id));
    setConfirmSuppr(null);
    db.del("commandes_fournisseurs","?id=eq."+id).catch(()=>{});
    if(timeoutSuppressionRef.current){
      clearTimeout(timeoutSuppressionRef.current);
      timeoutSuppressionRef.current=null;
      if(dernierSupprime)purgerFichiers(dernierSupprime); // purge l'action non annulée précédente avant de la remplacer
    }
    setDernierSupprime(cmd);
    timeoutSuppressionRef.current=setTimeout(()=>{
      purgerFichiers(cmd);
      setDernierSupprime(null);
      timeoutSuppressionRef.current=null;
    },6000);
  }
  function annulerSuppression(){
    if(!dernierSupprime)return;
    if(timeoutSuppressionRef.current){clearTimeout(timeoutSuppressionRef.current);timeoutSuppressionRef.current=null;}
    setCommandes(prev=>[...prev,dernierSupprime]);
    db.post("commandes_fournisseurs",commandeToRow(dernierSupprime)).catch(()=>{});
    setDernierSupprime(null);
  }
  function declencherAjoutPiece(id){setPieceCibleId(id);fileInputPieceRef.current?.click();}
  async function onFichierPieceChoisi(e){
    const file=e.target.files[0];e.target.value="";
    if(!file||!pieceCibleId)return;
    const cibleId=pieceCibleId;setPieceCibleId(null);
    const pieceId=cibleId+"_"+Date.now()+"_"+Math.random().toString(36).slice(2,6);
    try{
      const path="commandes/"+cibleId+"/pieces/"+pieceId+"_"+file.name;
      await db.uploadPhoto(path,file);
      const url=db.photoUrl(path);
      const cible=commandes.find(c=>c.id===cibleId);
      const piecesMaj=[...(cible?.pieces||[]),{id:pieceId,nom:file.name,url,dateAjout:today()}];
      setCommandes(prev=>prev.map(c=>c.id===cibleId?{...c,pieces:piecesMaj}:c));
      await db.patch("commandes_fournisseurs","?id=eq."+cibleId,{pieces:piecesMaj});
      setFlash("📎 Pièce jointe ajoutée");setTimeout(()=>setFlash(null),2000);
    }catch(err){setFlash("⚠ Impossible d'ajouter cette pièce jointe");setTimeout(()=>setFlash(null),2500);}
  }
  async function supprimerPiece(commandeId,pieceId){
    const cible=commandes.find(c=>c.id===commandeId);
    const piece=cible?.pieces?.find(p=>p.id===pieceId);
    const piecesMaj=(cible?.pieces||[]).filter(p=>p.id!==pieceId);
    setCommandes(prev=>prev.map(c=>c.id===commandeId?{...c,pieces:piecesMaj}:c));
    try{await db.patch("commandes_fournisseurs","?id=eq."+commandeId,{pieces:piecesMaj});}catch(e){}
    if(piece?.url){try{await db.deleteFile(pathDeUrlPhoto(piece.url));}catch(e){}}
  }
  function voirPiece(url){
    if(!url){setFlash("⚠ Pièce jointe introuvable");setTimeout(()=>setFlash(null),2500);return;}
    const onglet=window.open(url,"_blank");
    if(!onglet)window.location.href=url;
  }
  async function copierRelance(cmd){
    const modele=cmd.delaiLivraison?modeles.delaiDepasse:modeles.pasDeDelai;
    const texte=remplacerJetons(modele,cmd)+"\n\n"+SIGNATURE_RELANCE;
    const ok=await copierTexte(texte);
    setFlash(ok?"✅ Relance copiée dans le presse-papier":"⚠ Impossible de copier — vérifiez les permissions du navigateur");
    setTimeout(()=>setFlash(null),2500);
  }
  function voirAr(url){
    if(!url){setFlash("⚠ Aucun AR retrouvé pour cette commande");setTimeout(()=>setFlash(null),2500);return;}
    const onglet=window.open(url,"_blank");
    if(!onglet)window.location.href=url; // fenêtre bloquée par le navigateur : on ouvre dans l'onglet courant
  }
  async function migrerVersCloud(){
    setMigrationEnCours(true);
    try{
      const legacyCommandes=chargerCommandes();
      const legacyFournisseurs=chargerFournisseurs();
      const legacyModeles=chargerModeles();
      let compte=0;
      for(const c of legacyCommandes){
        let arUrl=null;
        if(c.hasAR){
          try{
            const blob=await chargerArPdf(c.id);
            if(blob){
              const path="commandes/"+c.id+"/"+(c.nomFichierSource||"ar.pdf");
              await db.uploadPhoto(path,new File([blob],c.nomFichierSource||"ar.pdf",{type:blob.type||"application/pdf"}));
              arUrl=db.photoUrl(path);
            }
          }catch(e){}
        }
        const piecesMigrees=[];
        for(const p of c.pieces||[]){
          try{
            const blob=await chargerPieceJointe(p.id);
            if(blob){
              const path="commandes/"+c.id+"/pieces/"+p.id+"_"+p.nom;
              await db.uploadPhoto(path,new File([blob],p.nom,{type:blob.type||"application/octet-stream"}));
              piecesMigrees.push({id:p.id,nom:p.nom,url:db.photoUrl(path),dateAjout:p.dateAjout});
            }
          }catch(e){}
        }
        const migree={...c,arUrl,hasAR:!!arUrl,pieces:piecesMigrees};
        try{await db.post("commandes_fournisseurs",commandeToRow(migree));compte++;}catch(e){}
      }
      for(const f of legacyFournisseurs){
        try{await db.upsert("fournisseurs_commandes",{nom:f},"nom");}catch(e){}
      }
      try{await sauverModelesCloud(legacyModeles);}catch(e){}
      localStorage.setItem(MIGRATION_CLOUD_FLAG_KEY,"1");
      setMigrationDispo(false);
      setFlash("☁ "+compte+" commande"+(compte>1?"s":"")+" migrée"+(compte>1?"s":"")+" vers le cloud");
      setTimeout(()=>setFlash(null),4000);
      const [fraiches,foursFraiches,modelesFrais]=await Promise.all([chargerCommandesCloud(),chargerFournisseursCloud(),chargerModelesCloud()]);
      setCommandes(fraiches);setFournisseurs(foursFraiches);setModeles(modelesFrais);
    }catch(e){
      setFlash("⚠ Erreur pendant la migration — réessayez");setTimeout(()=>setFlash(null),3000);
    }finally{setMigrationEnCours(false);}
  }

  if(chargement){
    return(<div style={{maxWidth:1400,margin:"0 auto",padding:"60px 16px",textAlign:"center",color:"#9CA3AF"}}>Chargement du suivi des commandes…</div>);
  }

  return(<div style={{maxWidth:1400,margin:"0 auto",padding:"20px 16px"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14,flexWrap:"wrap",gap:10}}>
      <div>
        <h2 style={{fontSize:20,fontWeight:700,margin:0}}>📦 Suivi des commandes fournisseurs</h2>
        <p style={{fontSize:12,color:"#9CA3AF",margin:"3px 0 0"}}>Visible sur tous les appareils connectés à l'appli.</p>
      </div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <input ref={fileInputArRef} type="file" accept="application/pdf" style={{display:"none"}} onChange={onFichierArChoisi}/>
        <input ref={fileInputPieceRef} type="file" accept="application/pdf,image/*" style={{display:"none"}} onChange={onFichierPieceChoisi}/>
        {onDemandeMateriel&&<button onClick={onDemandeMateriel} style={{...S.p1,fontSize:12,padding:"7px 14px",background:"#E8720C"}}>🛒 Matériel à commander</button>}
        <button onClick={()=>fileInputArRef.current?.click()} disabled={chargementAr} style={{...S.p2,fontSize:12,padding:"7px 14px"}}>{chargementAr?"Analyse en cours…":"📄 Importer un AR (PDF)"}</button>
        <button onClick={()=>setModalModeles(true)} style={{...S.p2,fontSize:12,padding:"7px 14px"}}>⚙ Modèles de relance</button>
        <button onClick={()=>setModalCommande({})} style={{...S.p1,fontSize:12,padding:"7px 14px"}}>+ Nouvelle commande</button>
      </div>
    </div>

    {migrationDispo&&<div style={{background:"#EEF4FF",border:"1px solid #1B4F8A",borderRadius:10,padding:"12px 14px",marginBottom:16,display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}>
      <div style={{fontSize:12,color:"#1B4F8A"}}>☁ Des commandes enregistrées sur cet appareil ne sont pas encore visibles sur les autres. Migrez-les une fois vers le cloud partagé.</div>
      <button onClick={migrerVersCloud} disabled={migrationEnCours} style={{...S.p1,fontSize:12,padding:"7px 14px"}}>{migrationEnCours?"Migration en cours…":"☁ Migrer vers le cloud"}</button>
    </div>}

    <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:14,background:"#F1F3F5",borderRadius:8,padding:4,width:"fit-content",maxWidth:"100%"}}>
      <button onClick={()=>setVue("materiel")} style={{border:"none",borderRadius:6,padding:"7px 16px",fontSize:12,fontWeight:600,cursor:"pointer",background:vue==="materiel"?"#1B4F8A":"transparent",color:vue==="materiel"?"#fff":"#6B7280"}}>🛒 À commander ({nbMateriel})</button>
      <button onClick={()=>setVue("actives")} style={{border:"none",borderRadius:6,padding:"7px 16px",fontSize:12,fontWeight:600,cursor:"pointer",background:vue==="actives"?"#1B4F8A":"transparent",color:vue==="actives"?"#fff":"#6B7280"}}>📋 En cours</button>
      <button onClick={()=>setVue("recues")} style={{border:"none",borderRadius:6,padding:"7px 16px",fontSize:12,fontWeight:600,cursor:"pointer",background:vue==="recues"?"#1B4F8A":"transparent",color:vue==="recues"?"#fff":"#6B7280"}}>✅ Reçues ({totalRecues})</button>
      <button onClick={()=>setVue("stats")} style={{border:"none",borderRadius:6,padding:"7px 16px",fontSize:12,fontWeight:600,cursor:"pointer",background:vue==="stats"?"#1B4F8A":"transparent",color:vue==="stats"?"#fff":"#6B7280"}}>📊 Statistiques</button>
    </div>

    {vue==="actives"&&(nbRetard>0||nbSansDelai>0)&&<div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:14}}>
      {nbRetard>0&&<span style={{background:"#FFF5F5",color:"#D73A49",fontSize:12,padding:"4px 12px",borderRadius:20,fontWeight:600}}>🔴 {nbRetard} en retard de livraison</span>}
      {nbSansDelai>0&&<span style={{background:"#FFF8E1",color:"#8A4B00",fontSize:12,padding:"4px 12px",borderRadius:20,fontWeight:600}}>🟡 {nbSansDelai} sans délai depuis 7j+</span>}
    </div>}

    {vue==="actives"&&dossierEtat!=="indisponible"&&dossierEtat!=="verification"&&<div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap",background:"#F8F9FA",border:"1px solid #E2E6EA",borderRadius:8,padding:"8px 12px",marginBottom:14,fontSize:12}}>
      {dossierEtat==="non_lie"&&<>
        <span style={{color:"#6B7280"}}>📁 Surveillance automatique du dossier Commandes : non liée.</span>
        <button onClick={lierDossier} style={{...S.p2,fontSize:11,padding:"4px 10px"}}>🔗 Lier le dossier Commandes</button>
      </>}
      {dossierEtat==="besoin_permission"&&<>
        <span style={{color:"#8A4B00"}}>🔓 Le dossier lié a besoin d'une autorisation pour reprendre la surveillance.</span>
        <button onClick={autoriserDossier} style={{...S.p2,fontSize:11,padding:"4px 10px"}}>Autoriser l'accès</button>
      </>}
      {dossierEtat==="actif"&&<>
        <span style={{color:"#22863A"}}>🟢 Dossier Commandes surveillé — nouveaux PDF détectés automatiquement.</span>
        <button onClick={()=>scanRef.current&&scanRef.current()} style={{...S.p2,fontSize:11,padding:"4px 10px"}}>🔄 Vérifier maintenant</button>
      </>}
      {journal.length>0&&<button onClick={()=>setJournalOuvert(!journalOuvert)} style={{...S.p2,fontSize:11,padding:"4px 10px",marginLeft:"auto"}}>{journalOuvert?"Masquer le journal":"Journal ("+journal.length+")"}</button>}
    </div>}
    {vue==="actives"&&journalOuvert&&journal.length>0&&<div style={{background:"#fff",border:"1px solid #E2E6EA",borderRadius:8,padding:"8px 12px",marginBottom:14,fontSize:11,color:"#6B7280",maxHeight:160,overflowY:"auto"}}>
      {journal.map((j,i)=><div key={i} style={{padding:"3px 0",borderBottom:i<journal.length-1?"1px solid #F3F4F6":"none"}}>{new Date(j.t).toLocaleString("fr-FR")} — {j.msg}</div>)}
    </div>}

    {vue==="actives"&&brouillons.length>0&&<div style={{background:"#FFF8E1",border:"1px solid #E8720C",borderRadius:10,padding:"12px 14px",marginBottom:16}}>
      <div style={{fontSize:13,fontWeight:700,color:"#8A4B00",marginBottom:8}}>🗂 À compléter ({brouillons.length}) — détectées automatiquement depuis le dossier Commandes</div>
      {brouillons.map(c=><div key={c.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,background:"#fff",border:"1px solid #F3D9A8",borderRadius:6,padding:"8px 10px",marginBottom:6}}>
        <div style={{fontSize:12}}>
          <strong>{c.fournisseur||"Fournisseur inconnu"}</strong>{c.numeroCommande?" — Cmd "+c.numeroCommande:""}{c.numeroChantier?" · "+c.numeroChantier:""}
          <div style={{fontSize:11,color:"#9CA3AF"}}>📎 {c.nomFichierSource||"AR importé"}</div>
        </div>
        <button onClick={()=>setModalCommande(c)} style={{...S.p1,fontSize:11,padding:"5px 10px",whiteSpace:"nowrap"}}>✏️ Compléter</button>
      </div>)}
    </div>}

    {vue!=="materiel"&&<input value={recherche} onChange={e=>setRecherche(e.target.value)} placeholder="🔍 Rechercher (fournisseur, n° commande, chantier, fournitures)…" style={{...S.inp,marginBottom:14}}/>}

    {flash&&<div style={{...S.ok,marginBottom:12}}>{flash}</div>}

    {vue==="materiel"&&<VueMaterielCommandes demandes={demandesMat?demandesMat.demandes:[]} disponible={demandesMat?demandesMat.disponible:null} recharger={demandesMat?demandesMat.recharger:async()=>{}} onDemandeMateriel={onDemandeMateriel}/>}

    {vue==="actives"&&<>
      <p style={{fontSize:11,color:"#9CA3AF",margin:"0 0 10px",textAlign:"right"}}>💡 Glissez les cartes entre les colonnes pour changer le type</p>
      {actives.length===0&&<div style={{textAlign:"center",padding:40,color:"#9CA3AF",background:"#fff",borderRadius:10,border:"1px solid #E2E6EA"}}>{q?"Aucune commande ne correspond à la recherche":"Aucune commande en cours"}</div>}
      {actives.length>0&&<div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(260px,1fr))",gap:14,overflowX:"auto"}}>
        {TYPES_COMMANDE.map(t=>{
          const liste=parType(t);
          const montant=montantColonne(t);
          return(<div key={t}
            data-type={t}
            onDragOver={e=>handleDragOver(e,t)}
            onDrop={e=>handleDrop(e,t)}
            onDragEnd={handleDragEnd}
            style={{background:dragOverType===t?"#EEF4FF":"#F1F3F5",borderRadius:10,border:"1.5px solid "+(dragOverType===t?"#1B4F8A":"#E2E6EA"),padding:"10px 10px",minHeight:120,transition:"background .15s,border-color .15s"}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:4}}>
              <span style={{fontSize:13,fontWeight:700,color:"#1B4F8A"}}>{t}</span>
              <span style={{fontSize:11,background:"#fff",border:"1px solid #E2E6EA",borderRadius:20,padding:"1px 8px",color:"#6B7280"}}>{liste.length}</span>
            </div>
            {montant>0&&<div style={{fontSize:11,color:"#6B7280",marginBottom:8}}>{fmtMontant(montant)}</div>}
            {montant===0&&<div style={{marginBottom:8}}/>}
            {liste.length===0&&<p style={{fontSize:12,color:"#9CA3AF",textAlign:"center",padding:"16px 0",margin:0}}>Vide</p>}
            {liste.map(c=><CarteCommande key={c.id} c={c} ficheLiee={ficheLieePour(c)} onOuvrirFiche={onOuvrirFiche} onCopier={copierRelance} onRecue={marquerRecue} onEdit={setModalCommande} onDelete={id=>setConfirmSuppr(id)} onVoirAr={voirAr} onAjouterPiece={declencherAjoutPiece} onVoirPiece={voirPiece} onSupprimerPiece={supprimerPiece} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd} isDragging={dragId===c.id}/>)}
          </div>);
        })}
      </div>}
    </>}

    {vue==="recues"&&<>
      {recues.length===0&&<div style={{textAlign:"center",padding:40,color:"#9CA3AF",background:"#fff",borderRadius:10,border:"1px solid #E2E6EA"}}>{q?"Aucune commande reçue ne correspond à la recherche":"Aucune commande reçue pour le moment"}</div>}
      {recues.length>0&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:12}}>
        {recues.map(c=><CarteCommande key={c.id} c={c} ficheLiee={ficheLieePour(c)} onOuvrirFiche={onOuvrirFiche} onCopier={copierRelance} onRecue={marquerRecue} onEdit={setModalCommande} onDelete={id=>setConfirmSuppr(id)} onVoirAr={voirAr} onAjouterPiece={declencherAjoutPiece} onVoirPiece={voirPiece} onSupprimerPiece={supprimerPiece} arrangeable={false}/>)}
      </div>}
    </>}

    {vue==="stats"&&<StatsCommandes commandes={commandes}/>}

    {modalCommande&&<ModalCommande initial={Object.keys(modalCommande).length?modalCommande:null} isEdit={!!modalCommande.id} initialArFile={modalCommande.id?null:modalArFile} commandes={commandes} fournisseurs={fournisseurs} onAddFournisseur={onAddFournisseur} onSave={modalCommande.id?modifier:ajouter} onClose={()=>{setModalCommande(null);setModalArFile(null);}}/>}
    {modalModeles&&<ModalModeles modeles={modeles} onSave={m=>{setModeles(m);setModalModeles(false);sauverModelesCloud(m);}} onClose={()=>setModalModeles(false)}/>}
    {confirmSuppr&&<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300}}>
      <div style={{background:"#fff",borderRadius:12,padding:24,width:340}}>
        <p style={{margin:"0 0 16px",fontWeight:600}}>Supprimer cette commande ?</p>
        <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}>
          <button onClick={()=>setConfirmSuppr(null)} style={S.p2}>Annuler</button>
          <button onClick={()=>supprimer(confirmSuppr)} style={{...S.p1,background:"#D73A49"}}>Supprimer</button>
        </div>
      </div>
    </div>}
    {dernierSupprime&&<div style={{position:"fixed",bottom:20,left:"50%",transform:"translateX(-50%)",background:"#1A1A2E",color:"#fff",padding:"10px 18px",borderRadius:8,display:"flex",alignItems:"center",gap:14,zIndex:400,boxShadow:"0 4px 16px rgba(0,0,0,0.25)",fontSize:13}}>
      <span>🗑 Commande supprimée</span>
      <button onClick={annulerSuppression} style={{background:"transparent",border:"1px solid rgba(255,255,255,0.4)",color:"#fff",padding:"4px 12px",borderRadius:6,cursor:"pointer",fontWeight:600,fontSize:12}}>Annuler</button>
    </div>}
  </div>);
}

// ─── DEMANDE DE MATÉRIEL (techniciens sur chantier) ──────────────────────
const MONO_MAT="ui-monospace,'SF Mono','Cascadia Mono',Menlo,Consolas,monospace";
const TYPES_DEMANDE={
  commander:{label:"À commander",color:"#1B4F8A",bg:"#EAF1FB",bord:"#AFC6E6"},
  renouveler:{label:"À renouveler",color:"#8A4B00",bg:"#FFF3DC",bord:"#F3D19A"},
};
// Origine d'une ligne de l'onglet Matériel : demande d'un technicien, stock bas, fiche chantier, fiche atelier.
// Elle se lit dans l'identifiant de la demande : "ch-…" = fiche chantier, "stock-…" (ou commentaire "Stock bas…" pour les
// anciennes lignes) = stock, le reste = demande faite avec l'assistant. Les pièces de suivi_pieces viennent des fiches atelier.
const ORIGINES_MAT={
  demande:{label:"Demande",ico:"🛒",color:"#8A4B00",bg:"#FFF3DC"},
  stock:{label:"Stock",ico:"🗃",color:"#374151",bg:"#F3F4F6"},
  chantier:{label:"Fiche chantier",ico:"🏗",color:COULEUR_CHANTIER,bg:"#E6F4F1"},
  atelier:{label:"Fiche atelier",ico:"📁",color:"#1B4F8A",bg:"#EEF4FF"},
};
function origineLigne(l){
  const id=String(l.demande_id||"");
  if(id.startsWith("ch-"))return "chantier";
  if(id.startsWith("stock-")||String(l.commentaire||"").startsWith("Stock bas"))return "stock";
  return "demande";
}
function BadgeOrigine({o}){
  const t=ORIGINES_MAT[o]||ORIGINES_MAT.demande;
  return <span style={{display:"inline-flex",alignItems:"center",gap:4,borderRadius:999,padding:"2px 9px",fontSize:11,fontWeight:700,whiteSpace:"nowrap",background:t.bg,color:t.color,border:"1px solid "+t.color+"55"}}>{t.ico} {t.label}</span>;
}
const CATEGORIES_MATERIEL=[
  {id:"roulements",nom:"Roulements"},
  {id:"garniture",nom:"Garniture"},
  {id:"levres",nom:"Joints à lèvres"},
  {id:"vavs",nom:"Joints VA/VS"},
  {id:"palier",nom:"Palier"},
  {id:"condo",nom:"Condensateur"},
  {id:"outils",nom:"Outils"},
  {id:"autre",nom:"Autre"},
];
const nomCategorieMat=id=>(CATEGORIES_MATERIEL.find(c=>c.id===id)||{}).nom||"";
const SERIES_ROULEMENTS=["63XX","62XX","60XX","NU","Autre"];
function refsRoulements(serie){
  return ROULEMENTS.filter(r=>r!=="Autre"&&(serie==="NU"?r.startsWith("NU"):r.startsWith(serie.slice(0,2))));
}
function decouperRef(r){
  const p=r.split(" ");const n=p[0]==="NU"?2:1;
  return [p.slice(0,n).join(" "),p.slice(n).join(" ")];
}
// Références recopiées telles qu'écrites dans la liste de l'atelier (espaces et casse compris).
// Liste à compléter : la capture d'écran s'arrêtait à RALE30-XL-NPP-B puis reprenait à RCSMA30/65-XL-FA106.
const PALIERS_FAMILLES=[
  {nom:"FY",refs:["FY508"]},
  {nom:"PASE",refs:["PASE30-XL-N","PASE40-XL-N","PASE50-XL-N"]},
  {nom:"RABR",refs:["RABRA30/62-XL-FA106","RABRB20/52-XL-FA106","RABRB25/62-FA106","RABRB30/72-XL-FA106","RABRB35/80-XL-FA106","RABRB40/85-XL-FA106"]},
  {nom:"RAE",refs:["RAE20-XL-NPP-B","RAE20-XL-NPP-FA106","RAE25-XL-NPP-B","RAE25-XL-NPP-FA106","RAE30-XL -NPP-B","RAE30-XL-NPP-FA106","RAE35 XL NPP B","RAE35-XL-NPP-FA106","RAE40-XL-NPP-FA106","RAE50 XL NPP FA106"]},
  {nom:"RALE",refs:["RALE20-XL-NPP-B","RALE20-XL-NPP-FA106","RALE25-NPP-B","RALE25-NPP-FA106","RALE30-XL-NPP-B"]},
  {nom:"RCSM",refs:["RCSMA30/65-XL-FA106","RCSMB20/65-XL-FA106","RCSMB25/65-XL-FA106"]},
  {nom:"SY",refs:["SY512 M sans roulements","SY15 TF","SY20 TF","SY25 TF","SY30 TF","SY50 TF","SY506 M","SY512 M Complet"]},
  {nom:"YAR / YAT / YET",refs:["YAR 206-2F","yar 212-2RF","YAT 203","Yet203 / Yar","Yet204","Yet205","Yet206","Yet207","Yet208","Yet209"]},
];
const CONDOS_UF=["1,5","2,5","3,5","4","5","6,3","7","8","10","12,5","14","15","16","20","25","30","35","40","45","50","60","70"];
function cfgMaterielVide(type){
  // sels : références cochées (roulements, paliers, capacités) ; vvs : VA et/ou VS ; texte : saisie libre ("Autre").
  return {type:type||"commander",serie:null,sels:[],autreCap:false,texte:"",qty:1,di:"",de:"",ep:"",levres:null,vvs:[],vvDi:"",fil:null,gmMobile:null,gmFixe:null,gmTexteM:"",gmTexteF:"",gmDiam:"",famille:null};
}
function nombrePositif(v){const n=parseFloat(String(v).replace(",","."));return isNaN(n)||n<=0?null:n;}
const fmtNb=n=>String(n).replace(".",",");
// Désignations générées pour chaque catégorie (liste vide tant que les choix sont incomplets).
// Plusieurs choix à la fois (références cochées, VA et VS, garniture mobile et fixe) : une ligne chacun,
// avec la même quantité.
function designationsMateriel(cat,c){
  const t=s=>(s||"").trim();
  const une=d=>d?[d]:[];
  switch(cat){
    case "roulements":return c.sels.concat(une(t(c.texte)));
    case "garniture":{
      const d=nombrePositif(c.gmDiam);
      const choix=[["mobile",c.gmMobile,c.gmTexteM],["fixe",c.gmFixe,c.gmTexteF]].filter(x=>x[1]);
      if(!choix.length||!d)return [];
      const out=[];
      for(const [genre,ref,texte] of choix){
        const r=ref==="__autre"?t(texte):ref;
        if(!r)return []; // un choix "Autre" sans référence bloque l'ajout
        out.push("GM "+genre+" "+r+" Ø"+fmtNb(d));
      }
      return out;
    }
    case "levres":{
      const a=nombrePositif(c.di),b=nombrePositif(c.de),e=nombrePositif(c.ep);
      if(!a||!b||!e||!c.levres)return [];
      return [fmtNb(a)+" × "+fmtNb(b)+" × "+fmtNb(e)+", "+(c.levres==="simple"?"simple":"double")+" lèvre"];
    }
    case "vavs":{const d=nombrePositif(c.vvDi);return(!c.vvs.length||!d)?[]:["VA","VS"].filter(v=>c.vvs.includes(v)).map(v=>v+fmtNb(d));}
    case "palier":return c.sels.concat(une(t(c.texte)));
    case "condo":{
      if(!c.fil)return [];
      const vals=c.sels.concat(c.autreCap?une(t(c.texte)):[]);
      return vals.map(v=>"Condensateur "+(c.fil==="fil"?"filaire":"à cosses")+" "+(/[a-zµ]/i.test(v)?v:v+"mf"));
    }
    default:return une(t(c.texte));
  }
}
function ilYa(iso){
  const t=new Date(iso).getTime();if(isNaN(t))return "";
  const m=Math.round((Date.now()-t)/60000);
  if(m<1)return "à l'instant";
  if(m<60)return "il y a "+m+" min";
  const h=Math.round(m/60);
  if(h<24)return "il y a "+h+" h";
  const j=Math.round(h/24);
  return j===1?"hier":"il y a "+j+" j";
}

// Lignes regroupées par demande (la plus récente d'abord), dans l'ordre de saisie à l'intérieur d'une demande.
function ordonnerDemandes(rows){
  const t=r=>new Date(r.created_at).getTime()||0;
  const recente={};
  rows.forEach(r=>{recente[r.demande_id]=Math.max(recente[r.demande_id]||0,t(r));});
  return rows.slice().sort((a,b)=>{
    if(a.demande_id!==b.demande_id)return (recente[b.demande_id]-recente[a.demande_id])||String(a.demande_id).localeCompare(String(b.demande_id));
    return t(a)-t(b);
  });
}
function regrouperDemandes(rows){
  const groupes=[];const index={};
  rows.forEach(r=>{if(index[r.demande_id]===undefined){index[r.demande_id]=groupes.length;groupes.push([]);}groupes[index[r.demande_id]].push(r);});
  return groupes;
}

// Demandes en attente (partagées entre le tableau de bord et l'onglet Commandes).
// disponible=false tant que la table n'existe pas : les boutons restent visibles mais mènent à l'écran d'activation.
function useDemandesMateriel(){
  const [etat,setEtat]=useState({demandes:[],disponible:null});
  const recharger=useCallback(async()=>{
    try{
      // fetch direct (et non db.get) : db.get renvoie [] en cas de coupure réseau, ce qui viderait la liste à tort.
      const r=await fetch(SUPA_URL+"/rest/v1/demandes_materiel?statut=eq.a_commander&order=created_at.desc&limit=500",{headers:H});
      const rows=await r.json();
      if(Array.isArray(rows)){setEtat({demandes:ordonnerDemandes(rows),disponible:true});return true;}
      if(rows&&rows.code==="PGRST205"){setEtat({demandes:[],disponible:false});return false;} // table pas encore créée
    }catch(e){/* hors ligne : on garde l'état précédent */}
    return null; // renvoie : true = table présente, false = table absente, null = indéterminé (réseau)
  },[]);
  useEffect(()=>{
    recharger();
    const t=setInterval(recharger,30000);
    const auRetour=()=>{if(!document.hidden)recharger();};
    window.addEventListener("focus",recharger);
    document.addEventListener("visibilitychange",auRetour);
    return()=>{clearInterval(t);window.removeEventListener("focus",recharger);document.removeEventListener("visibilitychange",auRetour);};
  },[recharger]);
  return {demandes:etat.demandes,disponible:etat.disponible,recharger};
}

// Alertes par mail (EmailJS) : voir Alertes.js
const CSS_MATERIEL=`
.mat{max-width:var(--lp,820px);margin:0 auto;padding:18px 16px 48px;color:#1A1A2E;font-size:15px;line-height:1.45}
.mat *{box-sizing:border-box}
.mat-ecran{display:flex;flex-direction:column;gap:16px}
.mat-h2{font-size:19px;line-height:1.25;margin:0;display:flex;align-items:center;gap:10px}
.mat-h2 svg{color:#1B4F8A;flex:none}
.mat-fil{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.mat-retour{border:1px solid #BFC8D4;background:#fff;border-radius:999px;min-height:44px;font-weight:600;cursor:pointer;padding:0 16px !important;color:#1A1A2E}
.mat-puce{display:inline-flex;align-items:center;gap:8px;border-radius:999px;min-height:44px;font-weight:700;font-size:14px;border:1.5px solid transparent;cursor:pointer;padding:0 14px !important}
.mat-puce small{font-weight:600;opacity:.75;font-size:12px}
.mat-puce--commander{background:#EAF1FB;color:#1B4F8A;border-color:#AFC6E6}
.mat-puce--renouveler{background:#FFF3DC;color:#8A4B00;border-color:#F3D19A}
.mat-puce--cat{background:#fff;border-color:#BFC8D4;color:#454B5A;cursor:default}
.mat-deux{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
.mat-gros{min-height:112px;border-radius:16px;border:2px solid #BFC8D4;background:#fff;font-size:21px;font-weight:700;cursor:pointer;padding:16px !important;display:flex;align-items:center;justify-content:center;text-align:center;color:#1A1A2E}
.mat-gros--commander{border-color:#1B4F8A;color:#1B4F8A;background:#EAF1FB}
.mat-gros--renouveler{border-color:#E8720C;color:#8A4B00;background:#FFF3DC}
.mat-gros--fin{border-color:#22863A;color:#22863A;background:#E9F6EC}
.mat-cats{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
.mat-cat{position:relative;min-height:116px;border-radius:14px;border:1.5px solid #DCE1E8;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;font-weight:700;font-size:15px;cursor:pointer;padding:12px 8px !important;text-align:center;color:#1A1A2E}
.mat-cat svg{color:#1B4F8A}
.mat-cat-n{position:absolute;top:8px;right:8px;background:#22863A;color:#fff;border-radius:999px;min-width:24px;height:24px;display:grid;place-items:center;font-size:12px;font-weight:700;padding:0 6px}
.mat-groupe{display:flex;flex-direction:column;gap:8px}
.mat-lib{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#667085}
.mat-rang{display:flex;flex-wrap:wrap;gap:8px}
.mat-choix{min-height:52px;border-radius:12px;border:1.5px solid #BFC8D4;background:#fff;font-weight:700;font-size:16px;cursor:pointer;padding:0 20px !important;color:#1A1A2E}
.mat-choix--s{min-height:48px;padding:0 16px !important;font-size:15px}
.mat-choix.on{border-color:#1B4F8A;background:#EAF1FB;color:#1B4F8A;box-shadow:inset 0 0 0 1px #1B4F8A}
.mat-refs{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}
.mat-refs-l{grid-template-columns:repeat(auto-fill,minmax(168px,1fr))}
.mat-ref-btn{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:6px !important;min-height:58px;font-family:ui-monospace,'SF Mono','Cascadia Mono',Menlo,Consolas,monospace;line-height:1.15}
.mat-ref-btn b{font-size:17px}
.mat-ref-btn small{font-size:11px;font-weight:600;color:#667085}
.mat-ref-btn.on small{color:#1B4F8A}
.mat-ref-long{font-family:ui-monospace,'SF Mono','Cascadia Mono',Menlo,Consolas,monospace;font-size:14px;overflow-wrap:anywhere;padding:6px 8px !important;min-height:52px}
.mat-champ{display:flex;flex-direction:column;gap:6px}
.mat-champ input,.mat-champ textarea{min-height:52px;width:100%;border:1.5px solid #BFC8D4;border-radius:12px;padding:10px 14px !important;background:#fff;font-size:16px;font-family:inherit}
.mat-trois{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px}
.mat-ajout{display:flex;flex-wrap:wrap;align-items:flex-end;gap:14px 18px;background:#fff;border:1px solid #DCE1E8;border-radius:14px;padding:14px}
.mat-qte-bloc{display:flex;flex-direction:column;gap:6px}
.mat-qte{display:inline-flex;align-items:center;border:1.5px solid #BFC8D4;border-radius:12px;overflow:hidden;background:#fff}
.mat-qte button{width:56px;height:52px;border:0;background:#F5F6F8;font-size:24px;font-weight:700;cursor:pointer;padding:0 !important;display:flex;align-items:center;justify-content:center;color:#1A1A2E}
.mat-qte output{min-width:60px;text-align:center;font-size:20px;font-weight:700;font-variant-numeric:tabular-nums}
.mat-apercu{flex:1 1 200px;min-width:0;font-size:14px;color:#454B5A;overflow-wrap:anywhere}
.mat-btn{min-height:52px;border-radius:12px;border:1.5px solid #BFC8D4;background:#fff;font-weight:700;font-size:16px;cursor:pointer;padding:0 20px !important;color:#1A1A2E}
.mat-btn--p{background:#1B4F8A;border-color:#1B4F8A;color:#fff}
.mat-btn--s{border-color:#1B4F8A;color:#1B4F8A}
.mat-btn--d{border-color:#D73A49;color:#D73A49}
.mat-btn[disabled]{opacity:.45;cursor:not-allowed}
.mat-btn--large{width:100%}
.mat-btn--petit{min-height:44px;padding:0 14px !important;font-size:14px}
.mat-aide{font-size:13.5px;color:#667085;margin:0}
.mat-alerte{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;background:#FFF1F2;border:1px solid #D73A49;color:#8A1F2B;border-radius:12px;padding:10px 14px;font-size:14px}
.mat-liste{background:#fff;border:1px solid #DCE1E8;border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:6px}
.mat-liste-t{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#667085}
.mat-ligne{display:flex;align-items:center;flex-wrap:wrap;gap:8px 10px;min-height:46px;border-bottom:1px solid #EEF1F5;padding:4px 0}
.mat-ligne:last-of-type{border-bottom:0}
.mat-ligne .mat-ref{flex:1 1 140px;min-width:0;overflow-wrap:anywhere}
.mat-ref{font-family:ui-monospace,'SF Mono','Cascadia Mono',Menlo,Consolas,monospace;font-weight:600}
.mat-x{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.mat-rm{width:44px;height:44px;border:0;background:transparent;color:#667085;font-size:18px;cursor:pointer;border-radius:10px;padding:0 !important;display:flex;align-items:center;justify-content:center}
.mat-ok{background:#E9F6EC;border:1px solid #22863A;border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:6px}
.mat-ok .mat-h2{color:#22863A}
.mat-panier{background:#1B4F8A;color:#fff;border-radius:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px 10px 16px;flex-wrap:wrap}
.mat-panier .mat-btn{background:#fff;color:#1B4F8A;border-color:#fff}
.mat-badge-btn{min-height:40px;cursor:pointer;font:inherit;padding:0 14px !important;font-size:13px;font-weight:700}
.mat-choix.multi.on::before{content:"✓";font-weight:700;margin-right:6px}
.mat-ref-btn,.mat-ref-long{position:relative}
.mat-ref-btn.multi.on::before,.mat-ref-long.multi.on::before{position:absolute;top:2px;right:6px;margin:0;font-size:12px}
.mat-n{display:inline-grid;place-items:center;min-width:20px;height:20px;margin-left:8px;padding:0 5px;border-radius:999px;background:#1B4F8A;color:#fff;font-size:12px;font-weight:700}
`;

function IcoMat({nom,taille}){
  const p={width:taille||36,height:taille||36,fill:"none",stroke:"currentColor",strokeWidth:1.8,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"};
  switch(nom){
    case "roulements":return(<svg {...p} viewBox="0 0 32 32"><circle cx="16" cy="16" r="13"/><circle cx="16" cy="16" r="6"/><circle cx="25.5" cy="16" r="1.7"/><circle cx="20.75" cy="24.2" r="1.7"/><circle cx="11.25" cy="24.2" r="1.7"/><circle cx="6.5" cy="16" r="1.7"/><circle cx="11.25" cy="7.8" r="1.7"/><circle cx="20.75" cy="7.8" r="1.7"/></svg>);
    case "garniture":return(<svg {...p} viewBox="0 0 32 32"><ellipse cx="16" cy="8" rx="11" ry="4.5"/><ellipse cx="16" cy="8" rx="5" ry="2"/><path d="M5 8v4c0 2.5 4.9 4.5 11 4.5s11-2 11-4.5V8"/><ellipse cx="16" cy="21" rx="11" ry="4.5"/><ellipse cx="16" cy="21" rx="5" ry="2"/><path d="M5 21v4c0 2.5 4.9 4.5 11 4.5s11-2 11-4.5v-4"/></svg>);
    case "levres":return(<svg {...p} viewBox="0 0 32 32"><circle cx="16" cy="16" r="13"/><circle cx="16" cy="16" r="8"/><path d="M21.7 10.3l-1.8 1.8M10.3 10.3l1.8 1.8M10.3 21.7l1.8-1.8M21.7 21.7l-1.8-1.8"/></svg>);
    case "vavs":return(<svg {...p} viewBox="0 0 32 32"><circle cx="16" cy="16" r="13"/><path d="M9.5 11.5L16 22l6.5-10.5"/></svg>);
    case "palier":return(<svg {...p} viewBox="0 0 32 32"><rect x="4" y="21" width="24" height="6" rx="1.2"/><path d="M8 21v-5a8 8 0 0 1 16 0v5"/><circle cx="16" cy="15" r="3.4"/><circle cx="7.5" cy="24" r="1"/><circle cx="24.5" cy="24" r="1"/></svg>);
    case "condo":return(<svg {...p} viewBox="0 0 32 32"><path d="M3 16h10M19 16h10M13 7v18M19 7v18"/></svg>);
    case "outils":return(<svg {...p} viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>);
    default:return(<svg {...p} viewBox="0 0 32 32"><rect x="4" y="4" width="24" height="24" rx="6"/><circle cx="10.5" cy="16" r="1.4" fill="currentColor"/><circle cx="16" cy="16" r="1.4" fill="currentColor"/><circle cx="21.5" cy="16" r="1.4" fill="currentColor"/></svg>);
  }
}
function BoutonChoixMat({actif,onClick,className,children}){
  return <button type="button" className={"mat-choix"+(className?" "+className:"")+(actif?" on":"")} aria-pressed={!!actif} onClick={onClick}>{children}</button>;
}
function ChampTexteMat({label,valeur,onChange,placeholder}){
  return(<label className="mat-champ"><span className="mat-lib">{label}</span><input type="text" value={valeur} onChange={e=>onChange(e.target.value)} placeholder={placeholder} autoComplete="off"/></label>);
}
// Saisie "texte + clavier décimal" plutôt que type="number" : selon la langue du clavier, un champ number
// peut refuser la virgule (valeur vide). On ne garde que chiffres et une seule virgule (le point devient virgule).
function nettoyerNombre(s){
  const v=String(s).replace(/[^0-9.,]/g,"").replace(/\./g,",");
  const i=v.indexOf(",");
  return i<0?v:v.slice(0,i+1)+v.slice(i+1).replace(/,/g,"");
}
function ChampNombreMat({label,valeur,onChange}){
  return(<label className="mat-champ"><span className="mat-lib">{label}</span><input type="text" inputMode="decimal" value={valeur} onChange={e=>onChange(nettoyerNombre(e.target.value))} placeholder="mm" autoComplete="off"/></label>);
}
function BadgeTypeMat({type,onClick}){
  const t=TYPES_DEMANDE[type]||TYPES_DEMANDE.commander;
  const st={display:"inline-flex",alignItems:"center",borderRadius:999,padding:"3px 10px",fontSize:12,fontWeight:700,whiteSpace:"nowrap",background:t.bg,color:t.color,border:"1px solid "+t.bord};
  return onClick
    ?<button type="button" className="mat-badge-btn" onClick={onClick} style={st} title="Changer le type">{t.label}</button>
    :<span style={st}>{t.label}</span>;
}

// Choix du matériel par catégorie (roulements, garniture… avec leurs listes) : partagé entre la demande de matériel
// et l'étape Matériel de la fiche chantier.
function ChoixMateriel({cat,cfg,setCfg}){
  const maj=patch=>setCfg(c=>({...c,...patch}));
  // Cocher / décocher une référence (mises à jour fonctionnelles : pas de touche perdue si on enchaîne vite).
  const basculerSel=v=>setCfg(c=>({...c,sels:c.sels.includes(v)?c.sels.filter(x=>x!==v):c.sels.concat([v])}));
  const basculerVv=v=>setCfg(c=>({...c,vvs:c.vvs.includes(v)?c.vvs.filter(x=>x!==v):c.vvs.concat([v])}));
    const aideMulti=<p className="mat-aide">Touchez-en plusieurs si besoin : la quantité choisie plus bas s'applique à chacun.</p>;
    switch(cat){
      case "roulements":{
        // La sélection est conservée quand on change de série : on peut cocher des 62XX puis des 63XX.
        const nb=s=>cfg.sels.filter(r=>refsRoulements(s).includes(r)).length;
        return(<>
          {aideMulti}
          <div className="mat-groupe"><span className="mat-lib">Série</span><div className="mat-rang">{SERIES_ROULEMENTS.map(s=>{const k=s==="Autre"?0:nb(s);return(<BoutonChoixMat key={s} actif={cfg.serie===s} onClick={()=>maj({serie:s})}>{s}{k>0&&<span className="mat-n">{k}</span>}</BoutonChoixMat>);})}</div></div>
          {cfg.serie&&cfg.serie!=="Autre"&&<div className="mat-groupe"><span className="mat-lib">Référence {cfg.serie}</span><div className="mat-refs">{refsRoulements(cfg.serie).map(r=>{const [b,s]=decouperRef(r);return(<BoutonChoixMat key={r} className="mat-ref-btn multi" actif={cfg.sels.includes(r)} onClick={()=>basculerSel(r)}><b>{b}</b>{s&&<small>{s}</small>}</BoutonChoixMat>);})}</div></div>}
          {cfg.serie==="Autre"&&<ChampTexteMat label="Référence du roulement" valeur={cfg.texte} onChange={v=>maj({texte:v})} placeholder="Texte libre"/>}
        </>);
      }
      case "garniture":{
        // Mobile et fixe sont indépendantes (on peut prendre l'une, l'autre ou les deux) ; retoucher un choix le retire.
        const bascule=(cle,v)=>setCfg(c=>({...c,[cle]:c[cle]===v?null:v}));
        const liste=(options,cle)=>options.map(o=>{const v=o==="Autre"?"__autre":o;return(<BoutonChoixMat key={o} className="multi" actif={cfg[cle]===v} onClick={()=>bascule(cle,v)}>{o}</BoutonChoixMat>);});
        return(<>
          <p className="mat-aide">Mobile, fixe ou les deux : chacune devient une ligne, avec le même diamètre d'arbre et la même quantité.</p>
          <div className="mat-groupe"><span className="mat-lib">Garniture mobile</span><div className="mat-rang">{liste(GM_MOBILE_OPTIONS,"gmMobile")}</div></div>
          {cfg.gmMobile==="__autre"&&<ChampTexteMat label="Référence garniture mobile" valeur={cfg.gmTexteM} onChange={v=>maj({gmTexteM:v})} placeholder="Texte libre"/>}
          <div className="mat-groupe"><span className="mat-lib">Garniture fixe</span><div className="mat-rang">{liste(GM_FIXE_OPTIONS,"gmFixe")}</div></div>
          {cfg.gmFixe==="__autre"&&<ChampTexteMat label="Référence garniture fixe" valeur={cfg.gmTexteF} onChange={v=>maj({gmTexteF:v})} placeholder="Texte libre"/>}
          {(cfg.gmMobile||cfg.gmFixe)&&<ChampNombreMat label="Diamètre arbre (mm)" valeur={cfg.gmDiam} onChange={v=>maj({gmDiam:v})}/>}
        </>);
      }
      case "levres":return(<>
        <div className="mat-trois"><ChampNombreMat label="Ø intérieur (mm)" valeur={cfg.di} onChange={v=>maj({di:v})}/><ChampNombreMat label="Ø extérieur (mm)" valeur={cfg.de} onChange={v=>maj({de:v})}/><ChampNombreMat label="Épaisseur (mm)" valeur={cfg.ep} onChange={v=>maj({ep:v})}/></div>
        <div className="mat-groupe"><span className="mat-lib">Lèvres</span><div className="mat-rang">{[["simple","Simple lèvre"],["double","Double lèvre"]].map(([v,l])=><BoutonChoixMat key={v} actif={cfg.levres===v} onClick={()=>maj({levres:v})}>{l}</BoutonChoixMat>)}</div></div>
      </>);
      case "vavs":return(<>
        <div className="mat-groupe"><span className="mat-lib">Type (VA, VS ou les deux)</span><div className="mat-rang">{["VA","VS"].map(v=><BoutonChoixMat key={v} className="multi" actif={cfg.vvs.includes(v)} onClick={()=>basculerVv(v)}>{v}</BoutonChoixMat>)}</div></div>
        <ChampNombreMat label="Ø intérieur (mm)" valeur={cfg.vvDi} onChange={v=>maj({vvDi:v})}/>
        <p className="mat-aide">VA puis 50 donne la référence VA50 ; VA et VS ensemble donnent VA50 et VS50.</p>
      </>);
      case "palier":{
        const fam=PALIERS_FAMILLES.find(f=>f.nom===cfg.famille);
        const nb=f=>cfg.sels.filter(r=>f.refs.includes(r)).length;
        return(<>
          {aideMulti}
          <div className="mat-groupe"><span className="mat-lib">Famille</span><div className="mat-rang">{PALIERS_FAMILLES.map(f=>{const k=nb(f);return(<BoutonChoixMat key={f.nom} actif={cfg.famille===f.nom} onClick={()=>maj({famille:f.nom})}>{f.nom}{k>0&&<span className="mat-n">{k}</span>}</BoutonChoixMat>);})}<BoutonChoixMat actif={cfg.famille==="Autre"} onClick={()=>maj({famille:"Autre"})}>Autre</BoutonChoixMat></div></div>
          {fam&&<div className="mat-groupe"><span className="mat-lib">Référence {fam.nom}</span><div className="mat-refs mat-refs-l">{fam.refs.map(r=><BoutonChoixMat key={r} className="mat-ref-long multi" actif={cfg.sels.includes(r)} onClick={()=>basculerSel(r)}>{r}</BoutonChoixMat>)}</div></div>}
          {cfg.famille==="Autre"&&<ChampTexteMat label="Référence du palier" valeur={cfg.texte} onChange={v=>maj({texte:v})} placeholder="Texte libre"/>}
        </>);
      }
      case "condo":return(<>
        {aideMulti}
        <div className="mat-groupe"><span className="mat-lib">Raccordement</span><div className="mat-rang">{[["fil","Filaire"],["cosse","À cosses"]].map(([v,l])=><BoutonChoixMat key={v} actif={cfg.fil===v} onClick={()=>maj({fil:v})}>{l}</BoutonChoixMat>)}</div></div>
        <div className="mat-groupe"><span className="mat-lib">Capacité</span><div className="mat-rang">{CONDOS_UF.map(u=><BoutonChoixMat key={u} className="multi" actif={cfg.sels.includes(u)} onClick={()=>basculerSel(u)}>{u}</BoutonChoixMat>)}<BoutonChoixMat className="multi" actif={cfg.autreCap} onClick={()=>setCfg(c=>({...c,autreCap:!c.autreCap}))}>Autre</BoutonChoixMat></div></div>
        {cfg.autreCap&&<ChampTexteMat label="Autre capacité" valeur={cfg.texte} onChange={v=>maj({texte:v})} placeholder="Ex. 22"/>}
      </>);
      case "outils":return <ChampTexteMat label="Quel outil ?" valeur={cfg.texte} onChange={v=>maj({texte:v})} placeholder="Texte libre"/>;
      default:return <ChampTexteMat label="Que faut-il commander ?" valeur={cfg.texte} onChange={v=>maj({texte:v})} placeholder="Texte libre"/>;
    }
}

function ChipStatutMat({s,actif,onClick}){
  return <button type="button" className="mat-choix mat-choix--s" aria-pressed={!!actif} onClick={onClick} style={actif?{borderColor:s.color,background:s.bg,color:s.color,boxShadow:"inset 0 0 0 1px "+s.color}:undefined}>{s.label}</button>;
}

// Étape Matériel de la fiche chantier : mêmes catégories et mêmes listes que "Matériel à commander",
// avec un état par ligne (à renouveler / à commander / utilisé, à ne pas renouveler).
function ChampMaterielChantier({valeur,onChange}){
  const lignes=lireMateriel(valeur);
  const [cat,setCat]=useState(null);
  const [cfg,setCfg]=useState(()=>cfgMaterielVide("commander"));
  const [statut,setStatut]=useState("renouveler");
  const [scan,setScan]=useState(false);
  const designations=cat?designationsMateriel(cat,cfg):[];
  const maj=nl=>onChange(JSON.stringify(nl));
  const majLigne=(id,champs)=>maj(lignes.map(l=>l.id===id?{...l,...champs}:l));
  function ajouter(){
    if(!designations.length)return;
    const base=Date.now().toString(36);
    maj(lignes.concat(designations.map((d,i)=>({id:base+i+Math.random().toString(36).slice(2,5),cat:nomCategorieMat(cat),designation:d,quantite:String(cfg.qty),statut}))));
    setCfg(c=>({...c,sels:[],autreCap:false,texte:"",qty:1,di:"",de:"",ep:"",vvDi:"",gmMobile:null,gmFixe:null,gmTexteM:"",gmTexteF:"",gmDiam:""}));
  }
  // Lignes issues du scan d'étiquettes : mêmes lignes que celles choisies par catégorie
  function ajouterScan(ls){
    if(ls.length){
      const base=Date.now().toString(36);
      maj(lignes.concat(ls.map((l,i)=>({id:base+i+Math.random().toString(36).slice(2,5),cat:l.cat,designation:l.designation,quantite:String(l.qty),statut:l.type}))));
    }
    setScan(false);
  }
  const etatDe=l=>STATUTS_MATERIEL.find(x=>x.id===(l.statut==="non_renouveler"?"utilise":l.statut))||STATUTS_MATERIEL[0];
  return(<div className="mat" style={{maxWidth:"none",padding:0,margin:0}}><style>{CSS_MATERIEL}</style>
    {lignes.length>0&&<div className="mat-liste" style={{marginBottom:14}}>
      <div className="mat-liste-t">Matériel de la fiche ({lignes.length})</div>
      {lignes.map(l=>{const st=etatDe(l);return(<div key={l.id} className="mat-ligne" style={{flexDirection:"column",alignItems:"stretch",padding:"8px 0"}}>
        {l.cat&&<span style={{fontSize:11,fontWeight:700,color:"#667085",textTransform:"uppercase",letterSpacing:".05em"}}>{l.cat}</span>}
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <span className="mat-ref" style={{flex:1,minWidth:0}}>{l.designation}</span>
          <input type="text" inputMode="numeric" aria-label="Quantité" value={l.quantite} onChange={e=>majLigne(l.id,{quantite:e.target.value.replace(/\D/g,"")})} style={{width:56,minHeight:44,textAlign:"center",border:"1.5px solid #BFC8D4",borderRadius:10,fontSize:16,fontWeight:700}}/>
          <button type="button" className="mat-rm" onClick={()=>maj(lignes.filter(x=>x.id!==l.id))} aria-label={"Retirer "+l.designation}>✕</button>
        </div>
        <div className="mat-rang">{STATUTS_MATERIEL.map(x=><ChipStatutMat key={x.id} s={x} actif={st.id===x.id} onClick={()=>majLigne(l.id,{statut:x.id})}/>)}</div>
      </div>);})}
    </div>}
    {scan&&<ScanDemande typeDefaut={statut} etats={STATUTS_MATERIEL} onRetour={()=>setScan(false)} onTermine={ajouterScan}/>}
    {!cat&&!scan&&<div className="mat-groupe">
      <span className="mat-lib">Ajouter du matériel : choisir une catégorie</span>
      <button type="button" className="mat-btn mat-btn--s mat-btn--large" onClick={()=>setScan(true)}>📷 Scanner une étiquette (QR code)</button>
      <div className="mat-cats" style={{gridTemplateColumns:"repeat(auto-fill,minmax(128px,1fr))"}}>{CATEGORIES_MATERIEL.map(c=>(<button type="button" key={c.id} className="mat-cat" style={{minHeight:96}} onClick={()=>{setCat(c.id);setCfg(cfgMaterielVide("commander"));}}><IcoMat nom={c.id} taille={32}/><span>{c.nom}</span></button>))}</div>
    </div>}
    {cat&&<div className="mat-ecran">
      <div className="mat-fil"><button type="button" className="mat-retour" onClick={()=>setCat(null)}>‹ Catégories</button></div>
      <h2 className="mat-h2"><IcoMat nom={cat} taille={26}/>{nomCategorieMat(cat)}</h2>
      <ChoixMateriel cat={cat} cfg={cfg} setCfg={setCfg}/>
      <div className="mat-ajout">
        <div className="mat-qte-bloc"><span className="mat-lib">{designations.length>1?"Quantité de chacun":"Quantité"}</span><div className="mat-qte"><button type="button" onClick={()=>setCfg(c=>({...c,qty:Math.max(1,c.qty-1)}))} aria-label="Diminuer">−</button><output>{cfg.qty}</output><button type="button" onClick={()=>setCfg(c=>({...c,qty:Math.min(99,c.qty+1)}))} aria-label="Augmenter">+</button></div></div>
        <div className="mat-qte-bloc"><span className="mat-lib">État</span><div className="mat-rang">{STATUTS_MATERIEL.map(x=><ChipStatutMat key={x.id} s={x} actif={statut===x.id} onClick={()=>setStatut(x.id)}/>)}</div></div>
        <div className="mat-apercu">{designations.length?<>Sera ajouté : {designations.map((d,i)=><React.Fragment key={d+i}>{i>0&&" + "}<span className="mat-ref">{d}</span> × {cfg.qty}</React.Fragment>)}</>:"Complétez les choix pour pouvoir ajouter."}</div>
        <button type="button" className="mat-btn mat-btn--s" disabled={!designations.length} onClick={ajouter}>{designations.length>1?"Ajouter les "+designations.length:"Ajouter"}</button>
      </div>
    </div>}
  </div>);
}

function PageDemandeMateriel({techs,sessionTech,onRetour,onVoirCommandes,onEnvoyee}){
  const listeTechs=(techs||[]).filter(t=>t!=="Autre");
  const [etape,setEtape]=useState("type"); // type | cat | cfg | more | recap | sent
  const [typeDefaut,setTypeDefaut]=useState("commander");
  const [cat,setCat]=useState(null);
  const [cfg,setCfg]=useState(()=>cfgMaterielVide("commander"));
  const [lignesCat,setLignesCat]=useState([]);
  const [panier,setPanier]=useState([]);
  const [confirmQuit,setConfirmQuit]=useState(false);
  const [derniere,setDerniere]=useState({nom:"",lignes:[]});
  const [tech,setTech]=useState(()=>listeTechs.includes(sessionTech)?sessionTech:null);
  const [chantier,setChantier]=useState("");
  const [commentaire,setCommentaire]=useState("");
  const [envoi,setEnvoi]=useState({enCours:false,erreur:null});
  const [resultat,setResultat]=useState(null);
  const idRef=useRef(1);
  useEffect(()=>{window.scrollTo(0,0);},[etape]);

  const maj=patch=>setCfg(c=>({...c,...patch}));
  const designations=cat?designationsMateriel(cat,cfg):[];

  function choisirType(t){setTypeDefaut(t);setCfg(cfgMaterielVide(t));setEtape("cat");}
  function ouvrirCat(id){setCat(id);setCfg(cfgMaterielVide(typeDefaut));setLignesCat([]);setConfirmQuit(false);setEtape("cfg");}
  function retourCat(){if(lignesCat.length){setConfirmQuit(true);return;}setEtape("cat");}
  function ajouter(){
    if(!designations.length)return;
    const nouvelles=designations.map(d=>({id:idRef.current++,cat:nomCategorieMat(cat),designation:d,qty:cfg.qty,type:cfg.type}));
    setLignesCat(a=>a.concat(nouvelles));
    maj({sels:[],autreCap:false,texte:"",qty:1,di:"",de:"",ep:"",vvDi:"",gmMobile:null,gmFixe:null,gmTexteM:"",gmTexteF:"",gmDiam:""});
  }
  // Lignes issues du scan d'étiquettes : elles rejoignent la demande comme les autres catégories
  function ajouterScan(lignes){
    if(!lignes.length)return;
    const nouvelles=lignes.map(l=>({id:idRef.current++,cat:l.cat,designation:l.designation,qty:l.qty,type:l.type}));
    setPanier(p=>p.concat(nouvelles));
    setDerniere({nom:"Scan d'étiquettes",lignes:nouvelles});
    setEtape("more");
  }
  function validerCat(){
    setDerniere({nom:nomCategorieMat(cat),lignes:lignesCat});
    setPanier(p=>p.concat(lignesCat));setLignesCat([]);setEtape("more");
  }
  function basculerTypeLigne(id){setPanier(p=>p.map(l=>l.id===id?{...l,type:l.type==="commander"?"renouveler":"commander"}:l));}
  function retirerLignePanier(id){
    const n=panier.filter(l=>l.id!==id);
    setPanier(n);if(!n.length)setEtape("cat");
  }
  function nouvelle(){
    setEtape("type");setCat(null);setCfg(cfgMaterielVide(typeDefaut));setLignesCat([]);setPanier([]);
    setChantier("");setCommentaire("");setResultat(null);setEnvoi({enCours:false,erreur:null});
  }
  async function envoyer(){
    if(!tech||!panier.length||envoi.enCours)return;
    setEnvoi({enCours:true,erreur:null});
    const demandeId="d"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    const ch=chantier.trim(),com=commentaire.trim();
    // created_at espacé d'1 ms par ligne : l'ordre de saisie est conservé à l'affichage.
    const base=Date.now();
    const rows=panier.map((l,i)=>({demande_id:demandeId,type:l.type,categorie:l.cat,designation:l.designation,quantite:l.qty,demandeur:tech,chantier:ch||null,commentaire:com||null,statut:"a_commander",created_at:new Date(base+i).toISOString()}));
    let res=null;
    try{res=await db.post("demandes_materiel",rows);}catch(e){}
    if(!Array.isArray(res)||res.length!==rows.length){
      const detail=res&&res.message?" ("+res.message+")":"";
      setEnvoi({enCours:false,erreur:"L'envoi n'a pas abouti"+detail+". Votre demande est conservée : réessayez."});
      return;
    }
    if(onEnvoyee)onEnvoyee();
    notifierDemande(rows.map(r=>({categorie:r.categorie,designation:r.designation,quantite:r.quantite})),tech);
    setResultat({nb:panier.length,tech,chantier:ch,lignes:panier});
    setPanier([]);setEnvoi({enCours:false,erreur:null});setEtape("sent");
  }

  const ligneListe=(l,extra)=>(<div className="mat-ligne" key={l.id}>
    <BadgeTypeMat type={l.type} onClick={extra&&extra.bascule?()=>basculerTypeLigne(l.id):undefined}/>
    <span className="mat-ref">{l.designation}</span><span className="mat-x">× {l.qty}</span>
    {extra&&extra.retirer&&<button type="button" className="mat-rm" onClick={()=>extra.retirer(l.id)} aria-label={"Retirer "+l.designation}>✕</button>}
  </div>);

  let corps=null;
  if(etape==="type"){
    corps=(<div className="mat-ecran">
      <div className="mat-fil"><button type="button" className="mat-retour" onClick={onRetour}>‹ Retour</button></div>
      <h2 className="mat-h2">Que voulez-vous faire ?</h2>
      <div className="mat-deux">
        <button type="button" className="mat-gros mat-gros--commander" onClick={()=>choisirType("commander")}>À commander</button>
        <button type="button" className="mat-gros mat-gros--renouveler" onClick={()=>choisirType("renouveler")}>À renouveler</button>
      </div>
      <p className="mat-aide">Vous pourrez changer ce choix article par article.</p>
    </div>);
  }else if(etape==="cat"){
    const n=panier.length;
    corps=(<div className="mat-ecran">
      <div className="mat-fil"><button type="button" className={"mat-puce mat-puce--"+typeDefaut} onClick={()=>setEtape("type")} aria-label="Changer le type par défaut">{TYPES_DEMANDE[typeDefaut].label} <small>changer</small></button></div>
      <h2 className="mat-h2">Quelle catégorie ?</h2>
      <button type="button" className="mat-btn mat-btn--s mat-btn--large" onClick={()=>setEtape("scan")}>📷 Scanner une étiquette (QR code)</button>
      <div className="mat-cats">{CATEGORIES_MATERIEL.map(c=>{const k=panier.filter(l=>l.cat===c.nom).length;return(<button type="button" key={c.id} className="mat-cat" onClick={()=>ouvrirCat(c.id)}><IcoMat nom={c.id} taille={38}/><span>{c.nom}</span>{k>0&&<span className="mat-cat-n" aria-label={k+" dans la demande"}>{k}</span>}</button>);})}</div>
      {n>0&&<div className="mat-panier"><span><strong>{n}</strong> article{n>1?"s":""} dans la demande</span><button type="button" className="mat-btn" onClick={()=>setEtape("recap")}>Voir et envoyer</button></div>}
    </div>);
  }else if(etape==="cfg"&&cat){
    corps=(<div className="mat-ecran">
      <div className="mat-fil"><button type="button" className="mat-retour" onClick={retourCat}>‹ Catégories</button></div>
      {confirmQuit&&<div className="mat-alerte" role="alert"><span>{lignesCat.length} article{lignesCat.length>1?"s":""} pas encore validé{lignesCat.length>1?"s":""} seront perdus.</span><span style={{display:"flex",gap:8}}><button type="button" className="mat-btn mat-btn--petit" onClick={()=>setConfirmQuit(false)}>Rester</button><button type="button" className="mat-btn mat-btn--petit mat-btn--d" onClick={()=>{setLignesCat([]);setConfirmQuit(false);setEtape("cat");}}>Quitter</button></span></div>}
      <h2 className="mat-h2"><IcoMat nom={cat} taille={26}/>{nomCategorieMat(cat)}</h2>
      <ChoixMateriel cat={cat} cfg={cfg} setCfg={setCfg}/>
      <div className="mat-ajout">
        <div className="mat-qte-bloc"><span className="mat-lib">{designations.length>1?"Quantité de chacun":"Quantité"}</span><div className="mat-qte"><button type="button" onClick={()=>maj({qty:Math.max(1,cfg.qty-1)})} aria-label="Diminuer">−</button><output>{cfg.qty}</output><button type="button" onClick={()=>maj({qty:Math.min(99,cfg.qty+1)})} aria-label="Augmenter">+</button></div></div>
        <div className="mat-qte-bloc"><span className="mat-lib">Type</span><div className="mat-rang">{["commander","renouveler"].map(t=><BoutonChoixMat key={t} className="mat-choix--s" actif={cfg.type===t} onClick={()=>maj({type:t})}>{TYPES_DEMANDE[t].label}</BoutonChoixMat>)}</div></div>
        <div className="mat-apercu">{designations.length?<>Sera ajouté : {designations.map((d,i)=><React.Fragment key={d+i}>{i>0&&" + "}<span className="mat-ref">{d}</span> × {cfg.qty}</React.Fragment>)}</>:"Complétez les choix pour pouvoir ajouter."}</div>
        <button type="button" className="mat-btn mat-btn--s" disabled={!designations.length} onClick={ajouter}>{designations.length>1?"Ajouter les "+designations.length:"Ajouter"}</button>
      </div>
      {lignesCat.length===0
        ?<p className="mat-aide">Ajoutez un ou plusieurs articles, puis validez la catégorie.</p>
        :<div className="mat-liste"><div className="mat-liste-t">Dans cette catégorie</div>
          {lignesCat.map(l=>ligneListe(l,{retirer:id=>setLignesCat(a=>a.filter(x=>x.id!==id))}))}
          <button type="button" className="mat-btn mat-btn--p mat-btn--large" onClick={validerCat}>Valider {nomCategorieMat(cat)}</button></div>}
    </div>);
  }else if(etape==="scan"){
    corps=<ScanDemande typeDefaut={typeDefaut} onRetour={()=>setEtape("cat")} onTermine={ajouterScan}/>;
  }else if(etape==="more"){
    corps=(<div className="mat-ecran">
      <div className="mat-ok"><h2 className="mat-h2">{derniere.nom} validé</h2>{derniere.lignes.map(l=>ligneListe(l))}</div>
      <h2 className="mat-h2">Autre chose à ajouter ?</h2>
      <div className="mat-deux"><button type="button" className="mat-gros" onClick={()=>setEtape("cat")}>Oui, une autre catégorie</button><button type="button" className="mat-gros mat-gros--fin" onClick={()=>setEtape("recap")}>Non, c'est tout</button></div>
    </div>);
  }else if(etape==="recap"){
    const groupes=panier.reduce((g,l)=>{(g[l.cat]=g[l.cat]||[]).push(l);return g;},{});
    const total=panier.reduce((a,l)=>a+l.qty,0);
    const ok=!!tech&&panier.length>0&&!envoi.enCours;
    corps=(<div className="mat-ecran">
      <div className="mat-fil"><button type="button" className="mat-retour" onClick={()=>setEtape("cat")}>‹ Catégories</button></div>
      <h2 className="mat-h2">Récapitulatif</h2>
      {Object.keys(groupes).map(nom=><div className="mat-liste" key={nom}><div className="mat-liste-t">{nom}</div>{groupes[nom].map(l=>ligneListe(l,{bascule:true,retirer:retirerLignePanier}))}</div>)}
      <p className="mat-aide">Touchez À commander / À renouveler sur une ligne pour changer son type.</p>
      <div className="mat-groupe"><span className="mat-lib">Qui demande ?</span><div className="mat-rang">{listeTechs.map(t=><BoutonChoixMat key={t} className="mat-choix--s" actif={tech===t} onClick={()=>setTech(tech===t?null:t)}>{t}</BoutonChoixMat>)}</div></div>
      <label className="mat-champ"><span className="mat-lib">N° de chantier — facultatif</span><input type="text" value={chantier} onChange={e=>setChantier(e.target.value)} onBlur={()=>{const m=chantier.trim().match(/^(?:de)?(\d+)$/i);if(m)setChantier("DE"+m[1]);}} placeholder="7945 devient DE7945" autoComplete="off"/></label>
      <label className="mat-champ"><span className="mat-lib">Commentaire — facultatif</span><textarea rows={2} value={commentaire} onChange={e=>setCommentaire(e.target.value)} placeholder="Précisions pour la commande"/></label>
      {envoi.erreur&&<div className="mat-alerte" role="alert">{envoi.erreur}</div>}
      <button type="button" className="mat-btn mat-btn--p mat-btn--large" disabled={!ok} onClick={envoyer}>{envoi.enCours?"Envoi…":"Envoyer la demande ("+total+" pièce"+(total>1?"s":"")+")"}</button>
      {!tech&&<p className="mat-aide">Choisissez qui demande pour pouvoir envoyer.</p>}
    </div>);
  }else if(etape==="sent"&&resultat){
    corps=(<div className="mat-ecran">
      <div className="mat-ok"><h2 className="mat-h2">Demande envoyée</h2><p style={{margin:0}}>{resultat.nb} article{resultat.nb>1?"s":""} demandé{resultat.nb>1?"s":""} par {resultat.tech}{resultat.chantier?" pour "+resultat.chantier:""}.</p><p className="mat-aide">Vous la retrouvez dans l'onglet Matériel. L'administration est prévenue par mail.</p></div>
      <div className="mat-liste">{resultat.lignes.map(l=>ligneListe(l))}</div>
      <div className="mat-deux"><button type="button" className="mat-btn mat-btn--p" onClick={nouvelle}>Nouvelle demande</button><button type="button" className="mat-btn" onClick={onVoirCommandes}>Voir dans {NOM_ONGLET_MATERIEL}</button></div>
    </div>);
  }
  return(<div className="mat"><style>{CSS_MATERIEL}</style>{corps}</div>);
}

// mode : "dash" (tableau de bord, lecture seule) | "groupe" (dans une demande, onglet Commandes) | "histo" (historique)
function LigneMateriel({l,mode,occupe,onCommande,onRemettre,onSuppr}){
  const groupe=mode==="groupe",histo=mode==="histo";
  const meta=groupe?l.categorie:[ORIGINES_MAT[origineLigne(l)].label,l.categorie,l.demandeur||"—",l.chantier,histo?"commandé "+ilYa(l.date_commande)+(l.statut==="recu"?" · reçu":""):ilYa(l.created_at)].filter(Boolean).join(" · ");
  const cadre=groupe
    ?{padding:"10px 14px",borderTop:"1px solid #EEF1F5"}
    :{background:"#fff",border:"1px solid #E2E6EA",borderRadius:10,padding:"12px 14px"};
  return(<div style={{display:"grid",gridTemplateColumns:"1fr auto",gap:"4px 12px",alignItems:"center",...cadre}}>
    <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:8,minWidth:0}}>
      <BadgeTypeMat type={l.type}/>
      <span style={{fontFamily:MONO_MAT,fontWeight:600,overflowWrap:"anywhere"}}>{l.designation}</span>
      <span style={{fontWeight:700,whiteSpace:"nowrap"}}>× {l.quantite}</span>
    </div>
    {mode!=="dash"&&<div style={{display:"flex",gap:6,alignItems:"center",gridColumn:2,gridRow:"1 / span 2"}}>
      {histo
        ?<button onClick={()=>onRemettre(l)} style={{...S.p2,fontSize:12,padding:"6px 12px"}}>↩ Remettre</button>
        :<button onClick={()=>onCommande(l)} disabled={occupe===l.id} style={{...S.p1,fontSize:12,padding:"8px 14px",opacity:occupe===l.id?0.6:1}}>✓ Commandé</button>}
      <button onClick={()=>onSuppr(l.id)} aria-label="Supprimer cette ligne" style={{...S.p2,fontSize:12,padding:"6px 10px",color:"#6B7280",borderColor:"#D1D5DB"}}>✕</button>
    </div>}
    <div style={{gridColumn:1,fontSize:12,color:"#6B7280"}}>
      {meta}
      {histo&&l.commentaire&&<div style={{marginTop:2,fontStyle:"italic"}}>« {l.commentaire} »</div>}
    </div>
  </div>);
}

function GroupeDemande({lignes,occupe,onCommande,onSuppr}){
  const p=lignes[0];
  return(<div style={{background:"#fff",border:"1px solid #E2E6EA",borderRadius:12,overflow:"hidden"}}>
    <div style={{background:"#F8F9FA",padding:"10px 14px",display:"flex",flexWrap:"wrap",alignItems:"baseline",gap:"2px 12px"}}>
      <span style={{fontWeight:700}}>👤 {p.demandeur||"—"}</span>
      {p.chantier&&<span style={{fontWeight:700,color:"#1B4F8A"}}>{p.chantier}</span>}
      <span style={{fontSize:12,color:"#6B7280"}}>{ilYa(p.created_at)}</span>
      <BadgeOrigine o={origineLigne(p)}/>
      {p.commentaire&&<div style={{flexBasis:"100%",fontSize:12,fontStyle:"italic",color:"#4B5563"}}>« {p.commentaire} »</div>}
    </div>
    {lignes.map(l=><LigneMateriel key={l.id} l={l} mode="groupe" occupe={occupe} onCommande={onCommande} onSuppr={onSuppr}/>)}
  </div>);
}

function PanneauAlerteMail(){
  const [ouvert,setOuvert]=useState(false);
  const [p,setP]=useState(null);
  const [enregistre,setEnregistre]=useState(false);
  const [test,setTest]=useState(null);
  useEffect(()=>{let a=false;chargerParamsApp().then(x=>{if(!a)setP(configMailDepuisParams(x));});return()=>{a=true;};},[]);
  if(!p)return null;
  const configure=!!(p.adresse.trim()&&p.service.trim()&&p.template.trim()&&p.cle.trim());
  const joursTxt=[1,2,3,4,5,6,0].filter(j=>p.jours.includes(j)).map(j=>NOMS_JOURS[j].toLowerCase()).join(", ");
  const statut=!p.resumeActif?"Résumé quotidien par mail désactivé":configure?"Résumé quotidien activé → "+p.adresse+" ("+(joursTxt||"aucun jour")+", dès "+p.heure+")":"Résumé quotidien activé, configuration EmailJS incomplète";
  const maj=patch=>setP(x=>({...x,...patch}));
  const basculerJour=j=>setP(x=>({...x,jours:x.jours.includes(j)?x.jours.filter(n=>n!==j):x.jours.concat([j])}));
  const cfgEnvoi=()=>({service:p.service.trim(),template:p.template.trim(),cle:p.cle.trim()});
  async function enregistrer(){
    // les deux anciens réglages "mail à chaque action" sont mis à zéro : il n'y a plus que le résumé quotidien
    const rows=[["alerte_resume_actif",p.resumeActif?"1":"0"],["resume_jours",p.jours.join(",")],["resume_heure",p.heure||"07:30"],["alerte_mail_actif","0"],["alerte_stock_actif","0"],["alerte_mail_adresse",p.adresse.trim()],["emailjs_service_id",p.service.trim()],["emailjs_template_id",p.template.trim()],["emailjs_public_key",p.cle.trim()]].map(([cle,valeur])=>({cle,valeur}));
    try{await db.upsert("parametres_app",rows,"cle");setEnregistre(true);setTimeout(()=>setEnregistre(false),2500);}
    catch(e){setTest({ok:false,detail:"Enregistrement impossible : "+e.message});}
  }
  async function tester(){
    setTest({enCours:true});
    try{
      const r=await envoyerViaEmailJS(cfgEnvoi(),{to_email:p.adresse.trim(),sujet:"Test — résumé quotidien Atelier PMV",message:"Ceci est un message de test envoyé depuis l'appli Atelier PMV.\n\nSi vous le recevez, l'envoi par mail fonctionne.",demandeur:"Test",chantier:""});
      setTest({ok:r.ok,detail:r.ok?"Mail de test envoyé à "+p.adresse.trim():r.detail});
    }catch(e){setTest({ok:false,detail:String((e&&e.message)||e)});}
  }
  async function envoyerMaintenant(){
    setTest({enCours:true});
    try{
      const resume=await composerResume();
      if(!resume){setTest({ok:false,detail:"Lecture du matériel et du stock impossible (connexion ?)."});return;}
      const r=await envoyerViaEmailJS(cfgEnvoi(),{to_email:p.adresse.trim(),sujet:resume.sujet,message:resume.message,demandeur:"",chantier:""});
      setTest({ok:r.ok,detail:r.ok?"Résumé envoyé à "+p.adresse.trim()+(resume.vide?" (rien à signaler pour le moment)":" : "+resume.sujet.replace("Résumé du jour — ","")):r.detail});
    }catch(e){setTest({ok:false,detail:String((e&&e.message)||e)});}
  }
  return(<div style={{...S.card,padding:"10px 14px",marginBottom:14}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}>
      <span style={{fontSize:13,fontWeight:600,color:p.resumeActif&&configure?"#22863A":"#4B5563"}}>🔔 {statut}</span>
      <button onClick={()=>setOuvert(!ouvert)} style={{...S.p2,fontSize:12,padding:"6px 12px"}}>{ouvert?"Fermer":"Régler"}</button>
    </div>
    {ouvert&&<div style={{marginTop:12,display:"flex",flexDirection:"column",gap:10}}>
      <label style={{display:"flex",alignItems:"center",gap:10,fontSize:13,fontWeight:600,cursor:"pointer"}}><input type="checkbox" checked={p.resumeActif} onChange={e=>maj({resumeActif:e.target.checked})}/>Envoyer un résumé par mail une fois par jour (plutôt qu'un mail à chaque action)</label>
      {p.resumeActif&&<div style={{display:"flex",flexDirection:"column",gap:8}}>
        <div style={{display:"flex",flexWrap:"wrap",gap:6,alignItems:"center"}}>
          <span style={{fontSize:12,color:"#6B7280",marginRight:4}}>Jours d'envoi :</span>
          {[1,2,3,4,5,6,0].map(j=>(<button key={j} type="button" onClick={()=>basculerJour(j)} aria-pressed={p.jours.includes(j)} style={{padding:"6px 12px",borderRadius:20,border:"1.5px solid "+(p.jours.includes(j)?"#1B4F8A":"#D1D5DB"),background:p.jours.includes(j)?"#EEF4FF":"#fff",color:p.jours.includes(j)?"#1B4F8A":"#6B7280",fontSize:12,fontWeight:p.jours.includes(j)?700:500,cursor:"pointer"}}>{NOMS_JOURS[j]}</button>))}
        </div>
        <div style={{display:"flex",flexWrap:"wrap",gap:8,alignItems:"center"}}>
          <span style={{fontSize:12,color:"#6B7280"}}>À partir de :</span>
          <input type="time" value={p.heure} onChange={e=>maj({heure:e.target.value})} style={{...S.inp,width:120}}/>
        </div>
        <div style={{fontSize:12,color:"#6B7280",lineHeight:1.5}}>Le résumé liste le matériel en attente (à commander, à renouveler){stockEnPause()?"":" et les stocks sous leur minimum"}. Il part à la première ouverture de l'appli après cette heure, les jours cochés, seulement s'il y a quelque chose à signaler : au plus un mail par jour.</div>
      </div>}
      <div><label style={S.lbl}>Adresse qui reçoit le résumé</label><input value={p.adresse} onChange={e=>maj({adresse:e.target.value})} style={S.inp} placeholder="commandes@pmvservices.fr"/></div>
      <div style={{fontSize:12,color:"#6B7280",lineHeight:1.5}}>L'envoi passe par <strong>EmailJS</strong> (compte gratuit sur emailjs.com, 200 mails par mois). Dans EmailJS, le modèle de mail doit avoir : destinataire <code>{"{{to_email}}"}</code>, objet <code>{"{{sujet}}"}</code>, contenu <code>{"<div style=\"white-space:pre-line\">{{message}}</div>"}</code>.</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:10}}>
        <div><label style={S.lbl}>Service ID</label><input value={p.service} onChange={e=>maj({service:e.target.value})} style={S.inp} placeholder="service_xxxxxxx"/></div>
        <div><label style={S.lbl}>Template ID</label><input value={p.template} onChange={e=>maj({template:e.target.value})} style={S.inp} placeholder="template_xxxxxxx"/></div>
        <div><label style={S.lbl}>Public Key</label><input value={p.cle} onChange={e=>maj({cle:e.target.value})} style={S.inp} placeholder="clé publique"/></div>
      </div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
        <button onClick={enregistrer} style={S.p1}>Enregistrer</button>
        <button onClick={tester} disabled={!configure||(test&&test.enCours)} style={{...S.p2,opacity:configure?1:0.5}}>{test&&test.enCours?"Envoi…":"Envoyer un mail de test"}</button>
        <button onClick={envoyerMaintenant} disabled={!configure||(test&&test.enCours)} style={{...S.p2,opacity:configure?1:0.5}}>📨 Envoyer le résumé maintenant</button>
        {enregistre&&<span style={{fontSize:12,color:"#22863A",fontWeight:600}}>✓ Enregistré</span>}
      </div>
      {test&&!test.enCours&&<div style={{fontSize:12,color:test.ok?"#22863A":"#B42318",wordBreak:"break-word"}}>{test.ok?"✓ ":"✕ "}{test.detail}</div>}
    </div>}
  </div>);
}

const SQL_MATERIEL=`create table demandes_materiel (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  demande_id text not null,
  type text not null default 'commander',
  categorie text,
  designation text not null,
  quantite integer not null default 1,
  demandeur text,
  chantier text,
  commentaire text,
  statut text not null default 'a_commander',
  date_commande timestamptz
);
alter table demandes_materiel enable row level security;
create policy "allow anon all" on demandes_materiel for all using (true) with check (true);

create table parametres_app (
  cle text primary key,
  valeur text
);
alter table parametres_app enable row level security;
create policy "allow anon all" on parametres_app for all using (true) with check (true);

insert into parametres_app (cle, valeur) values
  ('alerte_mail_adresse', 'commandes@pmvservices.fr'),
  ('alerte_mail_actif', '0');

notify pgrst, 'reload schema';`;

// Écran d'activation (composant partagé, voir Activation.js) : tant que les tables n'existent pas,
// les boutons "Matériel à commander" restent visibles et mènent ici.
function NoticeTablesMateriel({onVerifier}){
  return <NoticeActivation titre="Une étape reste à faire pour activer le matériel à commander" intro="La base de données doit recevoir deux petites tables. C'est à faire une seule fois, par le responsable (compte Supabase)." sql={SQL_MATERIEL} onVerifier={onVerifier}/>;
}

function PageActivationMateriel({onRetour,onVerifier}){
  return(<div style={{maxWidth:"var(--lp,820px)",margin:"0 auto",padding:"18px 16px 48px"}}>
    <button onClick={onRetour} style={{...S.p2,marginBottom:14}}>‹ Retour</button>
    <h2 style={{fontSize:20,fontWeight:700,margin:"0 0 14px"}}>🛒 Matériel à commander</h2>
    <NoticeTablesMateriel onVerifier={onVerifier}/>
  </div>);
}

// Modifications d'une ligne : renvoient true seulement si le serveur a confirmé (pas de faux succès hors ligne).
async function modifierLigneMateriel(id,corps){
  try{
    const r=await fetch(SUPA_URL+"/rest/v1/demandes_materiel?id=eq."+id,{method:"PATCH",headers:{...H,"Prefer":"return=representation"},body:JSON.stringify(corps)});
    const data=await r.json().catch(()=>null);
    return r.ok&&Array.isArray(data)&&data.length>0;
  }catch(e){return false;}
}
// Envoie dans l'onglet Matériel les lignes "à renouveler" / "à commander" d'une fiche chantier (une demande "ch-<id fiche>").
// Rejouable sans doublon : une ligne déjà envoyée est mise à jour, une ligne retirée ou passée en "utilisé" est retirée tant
// qu'elle n'a pas été commandée ; une ligne déjà commandée n'est jamais touchée.
async function synchroniserMaterielChantier({ficheId,de,client,lieu,tech,lignes}){
  const demandeId="ch-"+ficheId;
  const voulues=lignes.filter(l=>l.statut==="renouveler"||l.statut==="commander");
  let existantes;
  try{
    const r=await fetch(SUPA_URL+"/rest/v1/demandes_materiel?demande_id=eq."+encodeURIComponent(demandeId)+"&order=created_at&limit=500",{headers:H});
    existantes=await r.json();
  }catch(e){return {ok:false,raison:"reseau"};}
  if(!Array.isArray(existantes))return {ok:false,raison:existantes&&existantes.code==="PGRST205"?"absente":"erreur"};
  const cle=(c,d)=>(String(c||"")+"|"+String(d||"")).toLowerCase();
  const pool={};
  existantes.forEach(x=>{const k=cle(x.categorie,x.designation);(pool[k]=pool[k]||[]).push(x);});
  const aCreer=[];let maj=0,retirees=0,echec=false;
  const base=Date.now();
  for(const l of voulues){
    const q=Math.max(1,parseInt(l.quantite,10)||1);
    const ex=(pool[cle(l.cat,l.designation)]||[]).shift();
    if(!ex){
      aCreer.push({demande_id:demandeId,type:l.statut,categorie:l.cat||null,designation:l.designation,quantite:q,demandeur:tech||null,chantier:de||null,commentaire:"Fiche chantier"+([client,lieu].filter(Boolean).length?" · "+[client,lieu].filter(Boolean).join(" · "):""),statut:"a_commander",created_at:new Date(base+aCreer.length).toISOString()});
    }else if(ex.statut==="a_commander"&&(ex.type!==l.statut||ex.quantite!==q)){
      if(await modifierLigneMateriel(ex.id,{type:l.statut,quantite:q}))maj++;else echec=true;
    }
  }
  for(const k of Object.keys(pool))for(const ex of pool[k]){
    if(ex.statut!=="a_commander")continue;
    if(await supprimerLigneMateriel(ex.id))retirees++;else echec=true;
  }
  let crees=0;
  if(aCreer.length){
    const res=await db.post("demandes_materiel",aCreer);
    if(Array.isArray(res)&&res.length===aCreer.length)crees=res.length;else echec=true;
  }
  if(crees)notifierDemande(aCreer.map(l=>({categorie:l.categorie,designation:l.designation,quantite:l.quantite})),tech);
  return {ok:!echec,crees,maj,retirees,nouvelles:crees?aCreer:[]};
}
async function supprimerLigneMateriel(id){
  try{const r=await fetch(SUPA_URL+"/rest/v1/demandes_materiel?id=eq."+id,{method:"DELETE",headers:H});return r.ok;}
  catch(e){return false;}
}

// Onglet "Matériel" : demandes de matériel (à commander / à renouveler) + pièces à renouveler venues des fiches atelier.
// Onglet Matériel côté technicien : résumé, en lecture seule, des demandes faites par la personne
// (le traitement : commander, retirer, alertes mail… reste réservé aux administrateurs).
function PageMesDemandes({techs,sessionTech,onDemandeMateriel,pieces,fiches}){
  const liste=(techs||[]).filter(t=>t!=="Autre");
  const [qui,setQui]=useState(()=>liste.includes(sessionTech)?sessionTech:null);
  const [rows,setRows]=useState(null);
  const [erreur,setErreur]=useState(null);
  const charger=useCallback(async()=>{
    if(!qui){setRows(null);return;}
    try{
      const r=await fetch(SUPA_URL+"/rest/v1/demandes_materiel?demandeur=eq."+encodeURIComponent(qui)+"&order=created_at.desc&limit=200",{headers:H});
      const d=await r.json();
      if(Array.isArray(d)){setRows(d);setErreur(null);}
      else if(d&&d.code==="PGRST205"){setRows([]);setErreur("Le matériel à commander n'est pas encore activé.");}
    }catch(e){setErreur("Pas de connexion pour le moment : la liste affichée peut ne pas être à jour.");}
  },[qui]);
  useEffect(()=>{
    charger();
    const t=setInterval(charger,30000);
    window.addEventListener("focus",charger);
    return()=>{clearInterval(t);window.removeEventListener("focus",charger);};
  },[charger]);
  const groupes=rows?regrouperDemandes(ordonnerDemandes(rows)):[];
  const nbAttente=rows?rows.filter(l=>l.statut==="a_commander").length:0;
  return(<div style={{maxWidth:"var(--lp,900px)",margin:"0 auto",padding:"20px 16px"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:6,flexWrap:"wrap",gap:10}}>
      <h2 style={{fontSize:20,fontWeight:700,margin:0}}>🔧 Mes demandes de matériel</h2>
      {onDemandeMateriel&&<button onClick={onDemandeMateriel} style={{...S.p1,fontSize:12,padding:"7px 14px",background:"#E8720C"}}>🛒 Faire une demande</button>}
    </div>
    <p style={{fontSize:12,color:"#6B7280",margin:"0 0 14px"}}>Résumé de vos demandes. La commande est faite par l'administration.</p>
    <div style={{marginBottom:14}}>
      <div style={{fontSize:11,fontWeight:700,color:"#6B7280",textTransform:"uppercase",letterSpacing:".06em",marginBottom:6}}>Qui êtes-vous ?</div>
      <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
        {liste.map(t=>(<button key={t} onClick={()=>setQui(qui===t?null:t)} style={{padding:"8px 14px",borderRadius:20,border:"1.5px solid "+(qui===t?"#1B4F8A":"#D1D5DB"),background:qui===t?"#EEF4FF":"#fff",color:qui===t?"#1B4F8A":"#1A1A2E",fontSize:13,fontWeight:qui===t?700:500,cursor:"pointer"}}>{t}</button>))}
      </div>
    </div>
    {erreur&&<div style={{...S.alert,marginBottom:12}}>{erreur}</div>}
    {!qui&&<div style={{textAlign:"center",padding:30,color:"#9CA3AF",background:"#fff",borderRadius:10,border:"1px dashed #D1D5DB"}}>Choisissez votre nom pour voir vos demandes.</div>}
    {qui&&rows===null&&!erreur&&<div style={{textAlign:"center",padding:30,color:"#9CA3AF"}}>Chargement…</div>}
    {qui&&rows&&rows.length===0&&<div style={{textAlign:"center",padding:30,color:"#9CA3AF",background:"#fff",borderRadius:10,border:"1px dashed #D1D5DB"}}>Aucune demande pour le moment.</div>}
    {qui&&rows&&rows.length>0&&<p style={{fontSize:12,color:"#6B7280",margin:"0 0 10px"}}>{rows.length} ligne{rows.length>1?"s":""} · {nbAttente} en attente de commande</p>}
    <div style={{display:"flex",flexDirection:"column",gap:12}}>
      {groupes.map(g=>{const p=g[0];return(<div key={p.demande_id} style={{background:"#fff",border:"1px solid #E2E6EA",borderRadius:12,overflow:"hidden"}}>
        <div style={{background:"#F8F9FA",padding:"10px 14px",display:"flex",flexWrap:"wrap",alignItems:"baseline",gap:"2px 12px"}}>
          <span style={{fontSize:12,color:"#6B7280"}}>{ilYa(p.created_at)}</span>
          <BadgeOrigine o={origineLigne(p)}/>
          {p.chantier&&<span style={{fontWeight:700,color:"#1B4F8A"}}>{p.chantier}</span>}
          {p.commentaire&&<div style={{flexBasis:"100%",fontSize:12,fontStyle:"italic",color:"#4B5563"}}>« {p.commentaire} »</div>}
        </div>
        {g.map(l=>(<div key={l.id} style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:8,padding:"10px 14px",borderTop:"1px solid #EEF1F5"}}>
          <BadgeTypeMat type={l.type}/>
          <span style={{fontFamily:MONO_MAT,fontWeight:600,overflowWrap:"anywhere",flex:"1 1 140px",minWidth:0}}>{l.designation}</span>
          <span style={{fontWeight:700,whiteSpace:"nowrap"}}>× {l.quantite}</span>
          <span style={{fontSize:12,fontWeight:700,padding:"3px 10px",borderRadius:20,whiteSpace:"nowrap",background:l.statut==="a_commander"?"#FFF8E1":/^non_/.test(l.statut)?"#F3F4F6":"#E9F6EC",color:l.statut==="a_commander"?"#8A4B00":/^non_/.test(l.statut)?"#4B5563":"#22863A"}}>{l.statut==="a_commander"?"⏳ En attente":l.statut==="non_commande"?"✕ Non commandé":l.statut==="non_renouvele"?"✓ Pas à renouveler":l.statut==="recu"?"✅ Reçu":"📦 Commandé"+(l.date_commande?" "+ilYa(l.date_commande):"")}</span>
        </div>))}
      </div>);})}
    </div>
    <PiecesDesFiches pieces={pieces} fiches={fiches}/>
  </div>);
}

function PageMateriel({pieces,setPieces,demandesMat,onDemandeMateriel,fiches,onFicheUpdated,infos}){
  const [toutesDemandes,rechargerToutes]=useToutesDemandes();
  useEffect(()=>{
    // fetch direct : un échec réseau ne doit pas vider la liste
    fetch(SUPA_URL+"/rest/v1/suivi_pieces?order=created_at.desc",{headers:H}).then(r=>r.json()).then(rows=>{if(Array.isArray(rows))setPieces(rows);}).catch(()=>{});
  },[]);
  async function changerStatutPiece(id,statut,options){
    try{
      const quand=new Date().toISOString();
      const r=await fetch(SUPA_URL+"/rest/v1/suivi_pieces?id=eq."+id,{method:"PATCH",headers:{...H,"Prefer":"return=minimal"},body:JSON.stringify({statut,updated_at:quand})});
      if(!r.ok)return false;
      const p=pieces.find(x=>x.id===id);
      setPieces(prev=>prev.map(x=>x.id===id?{...x,statut,updated_at:quand}:x));
      // la fiche suit : « En commande » à la commande, « À remonter » quand plus rien n'est attendu
      if(!(options&&options.sansSuite)&&p&&p.fiche_id&&["Commande","Recu","Non_commande"].includes(statut)){
        try{const s=await appliquerSuite(p.fiche_id,statut==="Commande"?"commande":"reception");if(s.statut&&onFicheUpdated)onFicheUpdated(p.fiche_id,{statut_chantier:s.statut});}catch(e){/* la colonne se règle à la main sur le planning */}
      }
      return true;
    }catch(e){return false;}
  }
  const rechargerDemandes=async()=>{await rechargerToutes();if(demandesMat)await demandesMat.recharger();};
  async function changerDemande(id,corps){const ok=await modifierLigneMateriel(id,corps);await rechargerDemandes();return ok;}
  async function supprimerDemande(id){const ok=await supprimerLigneMateriel(id);await rechargerDemandes();return ok;}
  const parId=new Map(fiches.map(f=>[f.id,f]));
  // garnitures suivies par le stock : leur ligne « Pris du stock » n'est qu'une information (stock en service seulement)
  const etatStock=useEtatStock();
  const [articlesStock,setArticlesStock]=useState(null);
  useEffect(()=>{if(etatStock==="pause"){setArticlesStock(null);return;}lireStock().then(s=>{if(s.ok)setArticlesStock(s.articles);});},[etatStock]);
  const estSuivie=reference=>!!articlesStock&&suivieParStock(trouverArticle(articlesStock,reference));
  // échéance de la fiche (même calcul que le tableau de bord et le planning)
  const urgenceDe=l=>{const f=l.origine==="piece"?parId.get(l.ficheId):null,v=f&&infos?infos[l.ficheId]:null;return v&&!FICHES_CLOSES.includes(f.statut_chantier)?urgenceInfo(v,f.statut_chantier||"A_demonter"):null;};
  const colonneDe=ficheId=>{const f=parId.get(ficheId);if(!f)return null;const id=f.statut_chantier||"A_demonter",s=STATUTS_CHANTIER.find(x=>x.id===id);return{id,lib:s?s.label:id};};
  return(<div style={{maxWidth:"var(--lp,900px)",margin:"0 auto",padding:"20px 16px"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14,flexWrap:"wrap",gap:10}}>
      <h2 style={{fontSize:20,fontWeight:700,margin:0}}>🔧 Matériel</h2>
      {onDemandeMateriel&&<button onClick={onDemandeMateriel} style={{...S.p1,fontSize:12,padding:"7px 14px",background:"#E8720C"}}>🛒 Faire une demande</button>}
    </div>
    {demandesMat&&demandesMat.disponible===false&&<NoticeTablesMateriel onVerifier={demandesMat.recharger}/>}
    <VueMateriel pieces={pieces} fiches={fiches} infos={infos} demandes={toutesDemandes} estSuivie={estSuivie} urgenceDe={urgenceDe} colonneDe={colonneDe} onPiece={changerStatutPiece} onDemande={changerDemande} onSupprimerDemande={supprimerDemande}
      fournisseurs={<VueDossiers demandes={demandesMat?demandesMat.demandes:[]} pieces={piecesACommander(pieces,fiches,infos)} onPieceStatut={changerStatutPiece} recharger={rechargerDemandes}/>}
      pied={<><PanneauAlerteMail/><PanneauResumeCommercial/></>}/>
  </div>);
}

// Pièces des fiches atelier déjà commandées (jamais à commander). Le matériel pris du stock n'apparaît pas ici : la douchette compte le stock,
// et le stock qui atteint son minimum est signalé sur le tableau de bord et dans le mail du matin.
function GroupesInfoFiches({pieces}){
  const groupes=[];const idx={};
  pieces.forEach(p=>{const k=p.de||"";if(idx[k]===undefined){idx[k]=groupes.length;groupes.push({de:k,client:p.client,pieces:[]});}groupes[idx[k]].pieces.push(p);});
  return(<div style={{display:"flex",flexDirection:"column",gap:12}}>
    <p style={{fontSize:12,color:"#6B7280",margin:0}}>Pièces de fiches atelier déjà commandées : elles n'ont pas besoin d'être commandées une seconde fois.</p>
    {groupes.map(g=>(<div key={g.de||"sans"} style={{background:"#fff",border:"1px solid #E2E6EA",borderRadius:12,overflow:"hidden"}}>
      <div style={{background:"#F8F9FA",padding:"10px 14px",display:"flex",flexWrap:"wrap",alignItems:"baseline",gap:"2px 12px"}}>
        <span style={{fontWeight:700,color:"#1B4F8A"}}>{g.de||"Sans N° DE"}</span><BadgeOrigine o="atelier"/><span style={{fontSize:12,color:"#6B7280"}}>{g.client||"—"}</span>
      </div>
      {g.pieces.map(p=>(<div key={p.id} style={{padding:"10px 14px",borderTop:"1px solid #EEF1F5"}}>
        <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:8,minWidth:0}}>
          <span style={{fontSize:11,fontWeight:700,borderRadius:20,padding:"2px 9px",color:"#1B4F8A",background:"#EEF4FF",border:"1px solid #1B4F8A"}}>Déjà commandé</span>
          <span style={{fontFamily:MONO_MAT,fontWeight:600,overflowWrap:"anywhere"}}>{p.designation}</span>
          {p.reference&&<span style={{fontSize:11,color:"#6B7280",background:"#F5F6F8",borderRadius:4,padding:"1px 6px"}}>{p.reference}</span>}
        </div>
      </div>))}
    </div>))}
  </div>);
}

// Pièces à commander venues d'une fiche atelier (table suivi_pieces), regroupées par N° DE.
function GroupePiecesFiche({de,client,pieces,histo,occupe,onChanger,sansDevis}){
  return(<div style={{background:"#fff",border:"1px solid #E2E6EA",borderRadius:12,overflow:"hidden"}}>
    <div style={{background:"#F8F9FA",padding:"10px 14px",display:"flex",flexWrap:"wrap",alignItems:"baseline",gap:"2px 12px"}}>
      <span style={{fontWeight:700,color:"#1B4F8A"}}>{de||"Sans N° DE"}</span>
      <BadgeOrigine o="atelier"/>
      <span style={{fontSize:12,color:"#6B7280"}}>{client||"—"}</span>
      {!histo&&sansDevis&&pieces.some(p=>sansDevis.has(p.fiche_id))&&<span style={{fontSize:11,fontWeight:700,background:"#FFF7ED",color:"#B45309",border:"1px solid #F3D9A8",borderRadius:10,padding:"1px 8px"}}>⚠ Devis pas encore accepté</span>}
    </div>
    {pieces.map(p=>(<div key={p.id} style={{display:"grid",gridTemplateColumns:"1fr auto",gap:"4px 12px",alignItems:"center",padding:"10px 14px",borderTop:"1px solid #EEF1F5"}}>
      <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:8,minWidth:0}}>
        <BadgeTypeMat type="commander"/>
        <span style={{fontFamily:MONO_MAT,fontWeight:600,overflowWrap:"anywhere"}}>{p.designation}</span>
        {p.reference&&<span style={{fontSize:11,color:"#6B7280",background:"#F5F6F8",borderRadius:4,padding:"1px 6px"}}>{p.reference}</span>}
        {p.statut==="Recu"&&<span style={{fontSize:11,fontWeight:700,color:"#22863A"}}>✅ Reçue</span>}
      </div>
      {histo
        ?<button onClick={()=>onChanger(p,"A_recommander")} disabled={occupe===p.id} style={{...S.p2,fontSize:12,padding:"6px 12px"}}>↩ Remettre</button>
        :<button onClick={()=>onChanger(p,"Commande")} disabled={occupe===p.id} style={{...S.p1,fontSize:12,padding:"8px 14px",opacity:occupe===p.id?0.6:1}}>✓ Commandé</button>}
    </div>))}
  </div>);
}

function VueMaterielCommandes({demandes,disponible,recharger,onDemandeMateriel,piecesFiches=[],onPieceStatut,sansDevis}){
  const [filtre,setFiltre]=useState("tous");
  const [historique,setHistorique]=useState(null);
  const [confirmSuppr,setConfirmSuppr]=useState(null);
  const [occupe,setOccupe]=useState(null);
  const [erreur,setErreur]=useState(null);
  const ECHEC="L'action n'a pas abouti (connexion ?). Rien n'a été modifié : réessayez.";
  const chargerHisto=useCallback(async()=>{
    const rows=await db.get("demandes_materiel","?statut=in.(commande,recu)&order=date_commande.desc&limit=200");
    setHistorique(Array.isArray(rows)?rows:[]);
  },[]);
  useEffect(()=>{if(filtre==="historique")chargerHisto();},[filtre,chargerHisto]);
  async function commander(l){
    setOccupe(l.id);setErreur(null);
    const ok=await modifierLigneMateriel(l.id,{statut:"commande",date_commande:new Date().toISOString()});
    if(!ok)setErreur(ECHEC);
    await recharger();if(historique)await chargerHisto();
    setOccupe(null);
  }
  async function remettre(l){
    setErreur(null);
    const ok=await modifierLigneMateriel(l.id,{statut:"a_commander",date_commande:null});
    if(!ok)setErreur(ECHEC);
    await chargerHisto();await recharger();
  }
  async function supprimer(id){
    setErreur(null);
    const ok=await supprimerLigneMateriel(id);
    if(!ok)setErreur(ECHEC);
    setConfirmSuppr(null);await recharger();if(filtre==="historique")await chargerHisto();
  }
  async function changerPiece(p,statut){
    setOccupe(p.id);setErreur(null);
    const ok=onPieceStatut?await onPieceStatut(p.id,statut):false;
    if(!ok)setErreur(ECHEC);
    setOccupe(null);
  }
  const pAct=piecesFiches.filter(estAReco),pCmd=piecesFiches.filter(p=>p.statut==="Commande"||p.statut==="Recu");
  const pInfo=piecesFiches.filter(p=>p.statut==="Deja_commande"); // « Pris du stock » n'y figure pas : il est dans l'onglet Matériel de l'administrateur
  const nDem=demandes.filter(l=>l.type==="commander").length,nC=nDem+pAct.length,nR=demandes.length-nDem;
  const histo=filtre==="historique";
  const liste=histo?(historique||[]):demandes.filter(l=>filtre==="tous"||l.type===filtre);
  const piecesListe=histo?pCmd:(filtre==="tous"||filtre==="commander")?pAct:[];
  const groupesPieces=[];
  {const idx={};piecesListe.forEach(p=>{const k=p.de||"";if(idx[k]===undefined){idx[k]=groupesPieces.length;groupesPieces.push({de:k,client:p.client,pieces:[]});}groupesPieces[idx[k]].pieces.push(p);});}
  if(disponible===false)return <NoticeTablesMateriel onVerifier={recharger}/>;
  return(<div>
    <PanneauAlerteMail/>
    <PanneauResumeCommercial/>
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:14}}>
      {[["tous","Tout ("+(demandes.length+pAct.length)+")"],["commander","À commander ("+nC+")"],["renouveler","À renouveler ("+nR+")"]].concat(pInfo.length?[["fiches","Déjà commandé sur les fiches ("+pInfo.length+")"]]:[]).concat([["historique","Historique"]]).map(([id,lib])=>(
        <button key={id} onClick={()=>setFiltre(id)} style={{border:"1.5px solid "+(filtre===id?"#1B4F8A":"#D1D5DB"),background:filtre===id?"#EEF4FF":"#fff",color:filtre===id?"#1B4F8A":"#4B5563",borderRadius:20,padding:"6px 14px",fontSize:12,fontWeight:600,cursor:"pointer"}}>{lib}</button>
      ))}
    </div>
    {erreur&&<div style={{...S.alert,marginBottom:12}}>{erreur}</div>}
    {histo&&historique===null&&<div style={{textAlign:"center",padding:30,color:"#9CA3AF"}}>Chargement…</div>}
    {filtre==="fiches"&&<GroupesInfoFiches pieces={pInfo}/>}
    {filtre!=="fiches"&&liste.length===0&&piecesListe.length===0&&!(histo&&historique===null)&&<div style={{textAlign:"center",padding:40,color:"#9CA3AF",background:"#fff",borderRadius:10,border:"1px dashed #D1D5DB"}}>
      {histo?"Aucune ligne commandée pour le moment.":"Rien à commander pour le moment."}
      {!histo&&onDemandeMateriel&&<div style={{marginTop:14,display:"flex",justifyContent:"center"}}><button onClick={onDemandeMateriel} style={{...S.p1,fontSize:13}}>🛒 Faire une demande de matériel</button></div>}
    </div>}
    {liste.length>0&&(histo
      ?<div style={{display:"flex",flexDirection:"column",gap:8}}>
        {liste.map(l=><LigneMateriel key={l.id} l={l} mode="histo" onRemettre={remettre} onSuppr={setConfirmSuppr}/>)}
      </div>
      :<div style={{display:"flex",flexDirection:"column",gap:12}}>
        {regrouperDemandes(liste).map(g=><GroupeDemande key={g[0].demande_id} lignes={g} occupe={occupe} onCommande={commander} onSuppr={setConfirmSuppr}/>)}
      </div>)}
    {groupesPieces.length>0&&<div style={{display:"flex",flexDirection:"column",gap:12,marginTop:liste.length>0?12:0}}>
      {groupesPieces.map(g=><GroupePiecesFiche key={g.de||"sans"} de={g.de} client={g.client} pieces={g.pieces} histo={histo} occupe={occupe} onChanger={changerPiece} sansDevis={sansDevis}/>)}
    </div>}
    {confirmSuppr&&<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300}}>
      <div style={{background:"#fff",borderRadius:12,padding:24,width:340}}>
        <p style={{margin:"0 0 16px",fontWeight:600}}>Supprimer cette ligne ?</p>
        <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}>
          <button onClick={()=>setConfirmSuppr(null)} style={S.p2}>Annuler</button>
          <button onClick={()=>supprimer(confirmSuppr)} style={{...S.p1,background:"#D73A49"}}>Supprimer</button>
        </div>
      </div>
    </div>}
  </div>);
}

// largeur à partir de laquelle la barre d'onglets complète s'affiche (en dessous : menu ☰). Mesuré le 22/12/2026 : 13 onglets pour l'administrateur au nom très long = 1858 px de barre ; marge d'environ 20 px (dont la barre de défilement).
// À remesurer (pire cas : administrateur + nom très long) chaque fois qu'on ajoute un onglet ; l'épinglage de l'en-tête de fiche (52 / 56 px) suit le même seuil.
const SEUIL_BARRE=1880;
const TOUS_PROFILS=["admin","tech","commercial"],PROFILS_INTERNES=["admin","tech"];
const NAV_ITEMS=[
  {id:"dashboard",label:"🏠 Tableau de bord",roles:TOUS_PROFILS},
  {id:"accueil",label:"📁 Fiche Atelier",roles:TOUS_PROFILS},{id:"chantier",label:"🏗 Fiche Chantier",roles:TOUS_PROFILS},
  {id:"planning",label:"📋 Planning",roles:TOUS_PROFILS},
  {id:"rapport",label:"📧 Rapport",roles:TOUS_PROFILS},
  {id:"nonconformites",label:"⚠️ Non conformités",roles:TOUS_PROFILS}, // non-conformités écrites par chacun, vues par l'administrateur (17/11/2026) ; pas pour le profil Maintenance
  {id:"cheminees",label:"🚆 Suivi cheminées",roles:TOUS_PROFILS}, // tableau des cheminées / résistances de freinage (30/10/2026)
  {id:"courroies",label:"➰ Tension courroie",roles:PROFILS_INTERNES}, // fréquence à obtenir sur une courroie (22/12/2026)
  {id:"suivi",label:"🔧 Matériel",roles:PROFILS_INTERNES},
  ...(SUIVI_COMMANDES?[{id:"commandes",label:"📦 Commandes",roles:PROFILS_INTERNES}]:[]),
  {id:"stock",label:"🗃 Stock",roles:PROFILS_INTERNES},
  {id:"calendrier",label:"🗓 Calendrier",roles:TOUS_PROFILS},
  {id:"devis",label:"📞 Suivi clients",roles:["commercial"]},
  {id:"clients",label:"👥 Clients",roles:["admin","commercial"]},
  {id:"heures",label:"⏱ Heures",roles:["admin","commercial"]}, // heures passées par chantier, lues dans Google Agenda (30/12/2026)
  {id:"stats",label:"📊 Stats",roles:["admin"]},
  {id:"maintenance",label:"⚙️ Maintenance",roles:["maintenance"]},
];
// Ordre des onglets du profil Commercial (le suivi clients passe avant tout le reste)
const ORDRE_COMMERCIAL=["dashboard","devis","clients","calendrier","accueil","chantier","planning","rapport","nonconformites","cheminees","heures"];
const PAGES_COMMERCIAL=["dashboard","devis","clients","calendrier","accueil","chantier","planning","rapport","nonconformites","cheminees","heures","fiche","choix"];
function navPourRole(role){
  const l=NAV_ITEMS.filter(n=>n.roles.includes(role));
  return role==="commercial"?l.sort((a,b)=>ORDRE_COMMERCIAL.indexOf(a.id)-ORDRE_COMMERCIAL.indexOf(b.id)):l;
}
function pageAutorisee(page,role){
  if(role==="maintenance")return page==="maintenance"; // le profil Maintenance ne voit que sa page
  if(role==="admin")return true;
  if(role==="commercial")return PAGES_COMMERCIAL.includes(page);
  return page!=="stats"&&page!=="acces"&&page!=="devis"&&page!=="clients"&&page!=="heures"&&page!=="maintenance";
}

// Mode "Stock seul" (adresse /stock/, utilisée par l'icône PMV Stock du téléphone) : une seule page, sans menu.
// Mode « Gestion de stock » (adresse /poste/, application installée sur l'ordinateur du stock) : même page Stock, sans menu, avec le poste douchette ouvert d'office.
const MODE_POSTE=typeof window!=="undefined"&&/^\/poste(\/|$)/.test(window.location.pathname);
const PERSONNE_POSTE={id:"poste",nom:"Poste",prenom:"stock",initiales:"",profil:"tech"};
const MODE_STOCK=MODE_POSTE||(typeof window!=="undefined"&&(/^\/stock(\/|$)/.test(window.location.pathname)||/[?&]app=stock(&|$)/.test(window.location.search)));

// Les pages des fiches atelier, des fiches chantier et du planning ne sont jamais en lecture seule, même pour le profil Commercial : il les ouvre, les modifie et en crée comme un technicien (décision du 20/10/2026).
function EcritureAtelier({children}){return <LectureCtx.Provider value={false}>{children}</LectureCtx.Provider>;}

export default function App(){
  const [pinOk,setPinOk]=useState(()=>{try{return localStorage.getItem(CLE_PIN)==="1";}catch(e){return false;}});
  const [personnes,setPersonnes]=useState(null);const [erreurAcces,setErreurAcces]=useState(null);
  const [moiId,setMoiId]=useState(()=>{try{return sessionStorage.getItem(CLE_SESSION)||null;}catch(e){return null;}});
  const [changerPers,setChangerPers]=useState(false);const [menuPersonne,setMenuPersonne]=useState(false);
  const [demandeQui,setDemandeQui]=useState(null); // {cb} : « qui utilise l'application ? » demandé par une fiche
  const [retourFiche,setRetourFiche]=useState("accueil"); // page où revenir en quittant une fiche ouverte depuis le suivi clients ou la fiche client
  const [page,setPage]=useState(()=>loadDraft()?"fiche":"dashboard");const [sessionTech,setSessionTech]=useState(()=>loadDraft()?.sessionTech||null);const [ficheOuverte,setFicheOuverte]=useState(()=>{const d=loadDraft();return d?{id:d.ficheId,de:d.v?.de,client:d.v?.client,materiel_lieu:d.v?.materiel_lieu,type_materiel:d.typeMateriel,statut_chantier:d.statutChantier,etape_active:d.actif,etapes_validees:d.validees}:null;});const [ouvrirApercu,setOuvrirApercu]=useState(false);const [typeMat,setTypeMat]=useState(()=>loadDraft()?.typeMateriel||"Moteur");const [pieces,setPieces]=useState([]);const [demandeIdent,setDemandeIdent]=useState(false);const [pending,setPending]=useState(null);const [techs,setTechs]=useState(TECHNICIENS_FB);const [clients,setClients]=useState([]);const [categories,setCategories]=useState(()=>avecCategoriesDemandees(CATS_FB.map(n=>({nom:n,slug:slugCat(n)}))));const [fiches,setFiches]=useState([]);const [rapportFicheId,setRapportFicheId]=useState(null);const [seedValeurs,setSeedValeurs]=useState(null);

  useEffect(()=>{
    db.get("techniciens","?actif=eq.true&order=initiales").then(d=>{if(Array.isArray(d)&&d.length>0)setTechs(d.map(t=>t.initiales));}).catch(()=>{});
    db.get("clients","?order=nom").then(d=>{if(Array.isArray(d)&&d.length>0)setClients(d.map(c=>c.nom));}).catch(()=>{});
    chargerClientsRail();
    db.get("categories_photos","?actif=eq.true&order=ordre").then(d=>{if(Array.isArray(d)&&d.length>0)setCategories(avecCategoriesDemandees(d));
    db.get("suivi_pieces","?order=created_at.desc").then(d=>{if(Array.isArray(d))setPieces(d);});}).catch(()=>{});
  },[]);

  useEffect(()=>{
    const relire=()=>{if(!document.hidden)fetch(SUPA_URL+"/rest/v1/suivi_pieces?order=created_at.desc",{headers:H}).then(r=>r.json()).then(d=>{if(Array.isArray(d))setPieces(d);}).catch(()=>{});};
    const t=setInterval(relire,60000);
    window.addEventListener("focus",relire);
    return()=>{clearInterval(t);window.removeEventListener("focus",relire);};
  },[]);

  function onAddClient(nom){setClients(prev=>[...prev,nom].sort());}
  function ouvrirFicheDepuis(fiche,retour){setRetourFiche(retour);setFicheOuverte(fiche);setPage("fiche");}
  async function dupliquerFiche(f){
    const type=f.type_materiel||"Moteur";
    const idsIdentite=champsIdentitePour(type);
    let seed={};
    try{
      const rows=await db.get("fiche_valeurs","?fiche_id=eq."+f.id+"&champ_id=in.("+idsIdentite.join(",")+")");
      if(Array.isArray(rows))rows.forEach(r=>{seed[r.champ_id]=r.valeur;});
    }catch(e){}
    setSeedValeurs(seed);
    setFicheOuverte(null);
    setTypeMat(type);
    setPage("fiche");
  }
  function askIdent(fn){if(moi&&moi.initiales){fn(moi.initiales);return;}setDemandeIdent(true);setPending(()=>fn);}
  // Case "Entretien en atelier" de la fiche chantier : nouvelle fiche atelier préremplie (même mécanisme que "Dupliquer")
  function ouvrirAtelierDepuisChantier(seed,type){
    const aller=()=>{setSeedValeurs(seed);setFicheOuverte(null);setTypeMat(type);setPage("fiche");};
    if(sessionTech)aller();else askIdent(t=>{setSessionTech(t);aller();});
  }
  function confirmIdent(t){setSessionTech(t);setDemandeIdent(false);if(pending){pending(t);setPending(null);}}
  // rouvre une fiche avec ses données à jour (verrou : elle vient d'être libérée, ou son avancement a changé depuis l'ouverture de la liste) ; le brouillon local est abandonné
  const [cleFiche,setCleFiche]=useState(0);
  async function reouvrirFiche(id){
    clearDraft();
    try{
      const rows=await db.get("fiches","?id=eq."+id);
      if(Array.isArray(rows)&&rows[0]){setFicheOuverte(rows[0]);setFiches(prev=>prev.map(f=>f.id===id?{...f,...rows[0]}:f));setCleFiche(k=>k+1);}
    }catch(e){/* la fiche reste telle quelle */}
  }
  // une fiche tout juste créée n'était pas dans la liste de l'appli (Planning, onglet Rapport…) avant un rechargement : on la lit en base et on l'ajoute (28/10/2026)
  const fichesRef=useRef([]);fichesRef.current=fiches;
  function onFicheUpdated(id,updates){
    if(!fichesRef.current.some(f=>f.id===id)){
      db.get("fiches","?id=eq."+id).then(rows=>{if(Array.isArray(rows)&&rows[0])setFiches(prev=>prev.some(f=>f.id===id)?prev.map(f=>f.id===id?{...f,...rows[0],...updates}:f):[{...rows[0],...updates},...prev]);}).catch(()=>{});
    }
    setFiches(prev=>prev.map(f=>f.id===id?{...f,...updates}:f));if(ficheOuverte?.id===id)setFicheOuverte(prev=>({...prev,...updates}));
  }
  async function onStatutChange(ficheId,newStatut){await db.patch("fiches","?id=eq."+ficheId,{statut_chantier:newStatut});onFicheUpdated(ficheId,{statut_chantier:newStatut});}

  const devisCount=fiches.filter(f=>(f.statut_chantier||"A_demonter")==="Devis").length;

  const [commandesResume,setCommandesResume]=useState({retard:0,aCompleter:0});
  useEffect(()=>{
    if(!SUIVI_COMMANDES)return undefined;
    function rafraichir(){chargerCommandesCloud().then(c=>setCommandesResume(calculerResumeCommandes(c)));}
    rafraichir();
    const interval=setInterval(rafraichir,15000);
    window.addEventListener("focus",rafraichir);
    return()=>{clearInterval(interval);window.removeEventListener("focus",rafraichir);};
  },[]);
  const commandesAlerte=commandesResume.retard+commandesResume.aCompleter;

  // Matériel à commander (demandes des techniciens) : état partagé tableau de bord / onglet Commandes.
  const demandesMat=useDemandesMateriel();
  const [vueCommandesInit,setVueCommandesInit]=useState(null);
  const [origineDemande,setOrigineDemande]=useState("dashboard");
  const infosPieces=useInfosFiches(pieces); // devis, échéance et technicien des fiches qui ont des pièces
  const piecesAReco=piecesACommander(pieces,fiches,infosPieces);
  const badgeMateriel=demandesMat.demandes.length+piecesAReco.length;
  const badgeCommandes=commandesAlerte;
  function ouvrirDemande(depuis){setOrigineDemande(depuis);setPage("demande");}
  function voirMaterielCommandes(){setPage("suivi");}

  const [,setVersionConfig]=useState(0);
  useEffect(()=>{
    const off=surChangementConfig(()=>{synchroniserStatuts();setVersionConfig(x=>x+1);});
    chargerConfig();chargerConfigRapports();
    const relire=()=>{if(!document.hidden){chargerConfig();chargerConfigRapports();}};
    document.addEventListener("visibilitychange",relire);
    const t=setInterval(()=>{chargerConfig();chargerConfigRapports();},5*60*1000);
    return()=>{off();document.removeEventListener("visibilitychange",relire);clearInterval(t);};
  },[]);

  const width=useWidth();
  const isMobile=width<SEUIL_BARRE; // ne sert qu'à l'en-tête : barre d'onglets au-dessus, menu ☰ en dessous
  const tablette=isMobile&&width>=600; // tablette : la personne connectée (pastille + ⇄) est aussi dans l'en-tête, à côté du ☰ (téléphone : seulement dans le menu ☰)
  const [menuOuvert,setMenuOuvert]=useState(false);
  // Accès par personne : la liste vient de la base ; le profil de la personne choisie décide de ce qu'elle voit
  const chargerAcces=()=>{setErreurAcces(null);lirePersonnes().then(r=>{if(r.liste)setPersonnes(r.liste);else setErreurAcces(r.erreur);});};
  useEffect(()=>{chargerAcces();},[]);
  // Connexion de l'appareil à la base (supabase.js). Tant que la base est ouverte, elle est facultative (l'administrateur la fait depuis son menu) ;
  // une fois la base fermée aux appareils non connectés, la liste des personnes revient vide : l'écran de connexion s'affiche alors de lui-même.
  const [appareil,setAppareil]=useState(etatAppareil);
  const [connexionAppareil,setConnexionAppareil]=useState(false); // fenêtre « Connexion de l'appareil » ouverte par l'administrateur
  const [baseNeuve,setBaseNeuve]=useState(false);                 // « Base neuve : créer le premier administrateur »
  // connexion ou déconnexion de l'appareil : la page se recharge, pour que fiches, clients, réglages et planning (chargés une seule fois à l'ouverture, donc vides si la fenêtre était ouverte avant la connexion) soient relus avec le bon accès
  useEffect(()=>surAppareil(e=>{setAppareil(e);try{window.location.reload();}catch(err){chargerAcces();}}),[]);
  const moi=MODE_POSTE?PERSONNE_POSTE:(personnes&&moiId?(personnes.find(p=>p.id===moiId)||null):null);
  const role=moi?moi.profil:"tech";
  const admin=role==="admin",commercial=role==="commercial";
  const demanderQui=useCallback(cb=>setDemandeQui({cb}),[]);
  const ctxPersonne=React.useMemo(()=>({moi,demander:demanderQui}),[moi,demanderQui]);
  const suivi=useSuiviClients((commercial||admin)&&!!moi); // suivi clients (devis, prospection, rendez-vous) : chargé pour le Commercial et l'administrateur (fiche client)
  function choisirPersonne(p){
    if(p.initiales)setSessionTech(p.initiales);else if(moiId&&moiId!==p.id)setSessionTech(null);
    setMoiId(p.id);setChangerPers(false);setMenuPersonne(false);
    try{sessionStorage.setItem(CLE_SESSION,p.id);localStorage.setItem(CLE_DERNIERE,p.id);}catch(e){}
  }
  // une page interdite au profil (ex. tableau de bord pour le Commercial) renvoie vers sa page d'accueil
  useEffect(()=>{if(moi&&!pageAutorisee(page,role))setPage(role==="maintenance"?"maintenance":"dashboard");},[role,page,moi]);
  // la liste des fiches sert aussi au tableau de bord et à l'onglet Rapport : on la charge dès l'ouverture de l'appli
  useEffect(()=>{db.get("fiches","?order=created_at.desc").then(d=>{if(Array.isArray(d))setFiches(prev=>prev.length?prev:d);}).catch(()=>{});},[]);
  const archivage=useArchivage({actif:!!moiId&&!MODE_POSTE&&role!=="maintenance"&&role!=="commercial",
    clefTerminees:fiches.filter(f=>f.statut_chantier==="Termine").map(f=>f.id).join(","),preparer:preparerArchive,estPrise:estFichePrise});
  useEffect(()=>{
    if(!moiId)return undefined;
    const verifier=()=>{verifierResumeQuotidien();verifierResumeCommercial();};
    verifier();
    const auRetour=()=>{if(!document.hidden)verifier();};
    document.addEventListener("visibilitychange",auRetour);
    const t=setInterval(verifier,30*60*1000);
    return()=>{document.removeEventListener("visibilitychange",auRetour);clearInterval(t);};
  },[moiId]);
  if(!pinOk)return <EcranCode code={PIN_CODE} logo={LOGO_B64} onSucces={()=>setPinOk(true)}/>;
  if(!MODE_POSTE&&personnes===null)return <EcranChargement erreur={erreurAcces} onRetour={chargerAcces}/>;
  // appareil non connecté et aucune personne lisible : la base est fermée aux appareils non connectés (ou neuve) → connexion de l'appareil
  if(!appareil.connecte&&personnes&&personnes.length===0&&!baseNeuve)return <EcranConnexionAppareil obligatoire logo={LOGO_B64} onPremiere={MODE_POSTE||!/[?&]base-neuve(&|$)/.test(window.location.search)?null:()=>setBaseNeuve(true)}/>;
  if(!MODE_POSTE&&personnes.length===0)return <EcranPremierDemarrage codeAdmin={ADMIN_CODE} logo={LOGO_B64} onCree={p=>{setPersonnes([p]);choisirPersonne(p);}}/>;
  if(!moi)return <EcranQui personnes={personnes} derniereId={(()=>{try{return localStorage.getItem(CLE_DERNIERE);}catch(e){return null;}})()} logo={LOGO_B64} onChoisir={choisirPersonne}/>;
  const ecranChoix=(changerPers||demandeQui)&&<EcranQui personnes={personnes} derniereId={null} logo={LOGO_B64}
    titre={demandeQui?"Qui utilise l'application ?":"Changer de personne"}
    onChoisir={p=>{const cb=demandeQui&&demandeQui.cb;setDemandeQui(null);choisirPersonne(p);if(cb)cb(p);}}
    onAnnuler={()=>{const cb=demandeQui&&demandeQui.cb;setDemandeQui(null);setChangerPers(false);if(cb)cb(null);}}/>;
  // « Mon code » : la personne connectée pose, change ou retire son code personnel ; on relit la liste avant d'écrire (on n'écrase pas le travail d'une autre fenêtre)
  async function enregistrerMonCode(blob){
    const r=await lirePersonnes();if(!r.liste)throw new Error("lecture");
    const nl=r.liste.map(p=>p.id===moi.id?{...p,pin:blob||undefined}:p);
    await ecrirePersonnes(nl);setPersonnes(nl);
  }
  const fenetrePersonne=<>{menuPersonne&&<MenuPersonne moi={moi} onChanger={()=>{setMenuPersonne(false);setChangerPers(true);}} onAcces={()=>{setMenuPersonne(false);setMenuOuvert(false);setPage("acces");}} onFermer={()=>setMenuPersonne(false)}
      appareil={appareil} onMonCode={enregistrerMonCode} onConnecterAppareil={()=>{setMenuPersonne(false);setConnexionAppareil(true);}} onDeconnecterAppareil={()=>{setMenuPersonne(false);deconnecterAppareil();}}/>}
    {connexionAppareil&&<EcranConnexionAppareil logo={LOGO_B64} onConnecte={()=>setConnexionAppareil(false)} onAnnuler={()=>setConnexionAppareil(false)}/>}</>;
  // pastille de la personne connectée = bouton « changer de personne » ; sur tablette (avecBouton) elle ajoute le signe ⇄ pour montrer qu'on peut la toucher
  const chipPersonne=(compact,avecBouton)=><button onClick={()=>setMenuPersonne(true)} title={nomComplet(moi)+" — "+PROFILS[role].label+" (toucher pour changer de personne)"} aria-label={"Personne connectée : "+nomComplet(moi)+". Changer de personne"} style={{background:"rgba(255,255,255,0.2)",border:"1px solid rgba(255,255,255,0.4)",color:"#fff",padding:"3px 10px",borderRadius:20,fontSize:12,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap",maxWidth:avecBouton?200:150,overflow:"hidden",textOverflow:"ellipsis"}}>{PROFILS[role].icone}{compact?"":" "+nomCourt(moi)}{avecBouton?" ⇄":""}</button>;
  if(MODE_STOCK){
    return(<PersonneCtx.Provider value={ctxPersonne}><div style={S.app}>
      <div style={{...S.hdr,flexWrap:"nowrap",position:"sticky",top:0,zIndex:100}}>
        {MODE_POSTE
          ?<img src={(process.env.PUBLIC_URL||"")+"/poste96.png"} alt="" style={{height:38,width:38,objectFit:"contain",flexShrink:0}}/>
          :<img src={LOGO_B64} alt="PMV" style={{height:30,objectFit:"contain",borderRadius:4,flexShrink:0}}/>}
        <span style={{color:"#fff",fontWeight:700,fontSize:MODE_POSTE?20:16,marginLeft:10}}>{MODE_POSTE?"Gestion de stock":"Stock"}</span>
        <span style={{marginLeft:"auto",display:"flex",alignItems:"center",gap:10}}>{!MODE_POSTE&&chipPersonne(true)}<BoutonMiseAJour/>{!MODE_POSTE&&<a href="/" style={{color:"#fff",fontSize:12,opacity:0.85,textDecoration:"underline"}}>Application complète</a>}</span>
      </div>
      {(commercial||role==="maintenance")
        ?<div style={{maxWidth:520,margin:"40px auto",padding:"0 16px",textAlign:"center",color:"#6B7280",fontSize:14}}>Le stock n'est pas accessible avec ce profil.<div style={{marginTop:12}}><button onClick={()=>setChangerPers(true)} style={S.p1}>🔁 Changer de personne</button></div></div>
        :<PageStockRail techs={techs} sessionTech={sessionTech} admin={admin} clients={clients} modePoste={MODE_POSTE}/>}
      {fenetrePersonne}
      {ecranChoix}
    </div></PersonneCtx.Provider>);
  }

  const navItems=navPourRole(role);

  return(<PersonneCtx.Provider value={ctxPersonne}><LectureCtx.Provider value={commercial}><div style={S.app}>
    {/* ── HEADER ── */}
    <div id="entete-app" style={{...S.hdr,flexWrap:"nowrap",position:"sticky",top:0,zIndex:100}}>
      {/* Logo */}
      <img src={LOGO_B64} alt="PMV" style={{height:isMobile?30:40,objectFit:"contain",borderRadius:4,cursor:"pointer",flexShrink:0}} onClick={()=>{setPage("dashboard");setMenuOuvert(false);}}/>

      {/* Onglets — masqués sur mobile */}
      {!isMobile&&<div style={{display:"flex",alignItems:"center",gap:4,flex:1,justifyContent:"center"}}>
        {navItems.map(n=>(
          <button key={n.id} onClick={()=>setPage(n.id)} style={{background:page===n.id?"rgba(255,255,255,0.25)":"transparent",color:"#fff",border:"none",padding:"6px 5px",borderRadius:6,fontSize:13,cursor:"pointer",fontWeight:page===n.id?700:400,position:"relative",whiteSpace:"nowrap"}}>
            {n.label}
            {n.id==="planning"&&devisCount>0&&<span style={{position:"absolute",top:-4,right:-4,background:"#E8720C",color:"#fff",borderRadius:10,padding:"1px 5px",fontSize:9,fontWeight:700}}>{devisCount}</span>}
            {admin&&n.id==="suivi"&&badgeMateriel>0&&<span style={{position:"absolute",top:-4,right:-4,background:"#E8720C",color:"#fff",borderRadius:10,padding:"1px 5px",fontSize:9,fontWeight:700}}>{badgeMateriel}</span>}
            {n.id==="devis"&&suivi.nbAlertes>0&&<span style={{position:"absolute",top:-4,right:-4,background:"#D73A49",color:"#fff",borderRadius:10,padding:"1px 5px",fontSize:9,fontWeight:700}}>{suivi.nbAlertes}</span>}
            {n.id==="commandes"&&badgeCommandes>0&&<span style={{position:"absolute",top:-4,right:-4,background:commandesAlerte>0?"#D73A49":"#E8720C",color:"#fff",borderRadius:10,padding:"1px 5px",fontSize:9,fontWeight:700}}>{badgeCommandes}</span>}
          </button>
        ))}
      </div>}

      {/* Droite */}
      <div style={{display:"flex",alignItems:"center",gap:8,marginLeft:"auto",flexShrink:0}}>
        {!isMobile&&chipPersonne(false)}
        {tablette&&chipPersonne(false,true)}
        {!commercial&&role!=="maintenance"&&<BadgeStockage onClick={()=>setPage("stockage")}/>}
        {width>=700&&<BoutonMiseAJour/>}
        {/* Hamburger mobile */}
        {isMobile&&<button onClick={()=>setMenuOuvert(o=>!o)} style={{background:"rgba(255,255,255,0.15)",border:"none",color:"#fff",width:36,height:36,borderRadius:8,cursor:"pointer",fontSize:20,display:"flex",alignItems:"center",justifyContent:"center",lineHeight:1}}>
          {menuOuvert?"✕":"☰"}
        </button>}
      </div>
    </div>

    {/* ── MENU SANDWICH MOBILE ── */}
    {isMobile&&menuOuvert&&<div style={{position:"sticky",top:52,zIndex:99,background:"#1B4F8A",boxShadow:"0 4px 12px rgba(0,0,0,0.3)"}}>
      {navItems.map(n=>(
        <button key={n.id} onClick={()=>{setPage(n.id);setMenuOuvert(false);}} style={{display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%",background:page===n.id?"rgba(255,255,255,0.15)":"transparent",color:"#fff",border:"none",borderBottom:"1px solid rgba(255,255,255,0.1)",padding:"14px 20px",fontSize:15,fontWeight:page===n.id?700:400,cursor:"pointer",textAlign:"left"}}>
          <span>{n.label}</span>
          {n.id==="planning"&&devisCount>0&&<span style={{background:"#E8720C",color:"#fff",borderRadius:10,padding:"2px 8px",fontSize:11,fontWeight:700}}>{devisCount}</span>}
          {admin&&n.id==="suivi"&&badgeMateriel>0&&<span style={{background:"#E8720C",color:"#fff",borderRadius:10,padding:"2px 8px",fontSize:11,fontWeight:700}}>{badgeMateriel}</span>}
          {n.id==="devis"&&suivi.nbAlertes>0&&<span style={{background:"#D73A49",color:"#fff",borderRadius:10,padding:"2px 8px",fontSize:11,fontWeight:700}}>{suivi.nbAlertes}</span>}
          {n.id==="commandes"&&badgeCommandes>0&&<span style={{background:commandesAlerte>0?"#D73A49":"#E8720C",color:"#fff",borderRadius:10,padding:"2px 8px",fontSize:11,fontWeight:700}}>{badgeCommandes}</span>}
        </button>
      ))}
      <button onClick={()=>{setMenuPersonne(true);setMenuOuvert(false);}} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,width:"100%",background:"rgba(255,255,255,0.12)",color:"#fff",border:"none",borderTop:"1px solid rgba(255,255,255,0.2)",padding:"14px 20px",fontSize:15,cursor:"pointer",textAlign:"left"}}>
        <span style={{minWidth:0,overflowWrap:"anywhere"}}>{PROFILS[role].icone} {nomComplet(moi)}<span style={{display:"block",fontSize:12,opacity:0.85}}>{PROFILS[role].label}</span></span>
        <span style={{fontSize:12,opacity:0.85,whiteSpace:"nowrap"}}>Changer</span>
      </button>
      {width<700&&<button type="button" onClick={mettreAJour} style={{display:"flex",alignItems:"center",gap:10,width:"100%",background:"transparent",color:"#fff",border:"none",borderTop:"1px solid rgba(255,255,255,0.2)",padding:"12px 20px",fontSize:14,cursor:"pointer",textAlign:"left"}}><IconeMaj/> Mettre à jour l'application</button>}
    </div>}

    {fenetrePersonne}
    {ecranChoix}
    {demandeIdent&&<ModalIdent techs={techs} onConfirm={confirmIdent}/>}
    {page==="maintenance"&&role==="maintenance"&&<PageMaintenance nom={nomComplet(moi)} statutsBase={STATUTS_BASE}
      catalogue={{
        atelier:[["Moteur","Moteur électrique"],["Pompe","Pompe"],["Moto-réducteur","Moto-réducteur"],["Ventilateur","Ventilateur"],[TYPE_CHEMINEE,"Cheminée de freinage"],["Autre","Autre matériel"]].map(([t,l])=>({cle:t,libelle:l,base:()=>champsPourTypeBase(t),variantesEtapes:()=>variantesEtapesPourType(t)})),
        chantier:TYPES_CHANTIER.map(t=>({cle:"ch:"+t,libelle:t,base:()=>champsChantierPourTypeBase(t)}))
      }}
      rapports={{champsDe:champsRapportListe,categories:(categories||[]).map(c=>c.nom).filter(Boolean),fiches:fiches,apercu:apercuRapportMaintenance,preparer:(type,ficheId)=>preparerRapport(ficheId,type,null)}}
      rendreApercu={(liste,etape)=><div>{liste.map(c=><UnChamp key={c.id} c={c} v={{}} onChange={()=>{}} techs={techs} clients={clients} onAddClient={()=>{}} ficheId={null} cheminBase="" photos={[]} onPhotoAdded={()=>{}} onPhotoRemoved={()=>{}} etape={etape}/>)}</div>}/>}
    {page==="dashboard"&&role!=="maintenance"&&(commercial?<DashboardCommercial suivi={suivi} items={navItems} onNaviguer={setPage} clients={clients}/>:<PageDashboard archivage={archivage} admin={admin} clients={clients} fiches={fiches} pieces={piecesAReco} commandesResume={commandesResume} demandesMat={demandesMat} onDemandeMateriel={()=>ouvrirDemande("dashboard")} onVoirMateriel={voirMaterielCommandes} onOuvrirFiche={f=>{setFicheOuverte(f);setPage("fiche");}} onNaviguer={setPage}/>)}
    {page==="accueil"&&<EcritureAtelier><PageAccueil fiches={fiches} setFiches={setFiches} categories={categories} onNew={()=>askIdent(t=>{setSessionTech(t);setPage("choix");})} onOpen={f=>{setFicheOuverte(f);setPage("fiche");}} onApercu={f=>{setOuvrirApercu(true);setFicheOuverte(f);setPage("fiche");}} onStatutChange={onStatutChange} onDupliquer={dupliquerFiche}/></EcritureAtelier>}
    {page==="choix"&&<EcritureAtelier><PageChoix onChoisir={m=>{if(m!=="Moteur"&&m!=="Pompe"&&m!=="Moto-réducteur"&&m!=="Ventilateur"&&m!=="Autre"&&m!==TYPE_CHEMINEE){alert("Bientôt disponible.");return;}setFicheOuverte(null);setTypeMat(m);setPage("fiche");}} onRetour={()=>{setPage(retourFiche);setRetourFiche("accueil");}}/></EcritureAtelier>}
    {page==="fiche"&&<EcritureAtelier><PageFiche key={"fiche-"+cleFiche} onReouvrir={reouvrirFiche} ficheInit={ficheOuverte} typeMateriel={ficheOuverte?.type_materiel||typeMat} sessionTech={sessionTech||"—"} techs={techs} clients={clients} onAddClient={onAddClient} categories={categories} onRetour={()=>{setPage(retourFiche);setRetourFiche("accueil");setFicheOuverte(null);}} onFicheUpdated={onFicheUpdated} ouvrirApercu={ouvrirApercu} onClearApercu={()=>setOuvrirApercu(false)} onOpenRapport={id=>{setRapportFicheId(id);setPage("rapport");}} onOuvrirCommandes={SUIVI_COMMANDES?()=>setPage("commandes"):null} seedValeurs={seedValeurs} onSeedConsumed={()=>setSeedValeurs(null)}/></EcritureAtelier>}
    {page==="planning"&&<EcritureAtelier><PagePlanning fiches={fiches} clients={clients} onOuvrirFiche={f=>{setFicheOuverte(f);setPage("fiche");}} onStatutChange={onStatutChange} onNouvelleFiche={()=>askIdent(t=>{setSessionTech(t);setRetourFiche("planning");setPage("choix");})}/></EcritureAtelier>}
    {page==="rapport"&&!rapportFicheId&&<PageRapportsListe fiches={fiches} onOpen={f=>setRapportFicheId(f.id)}/>}
    {page==="rapport"&&rapportFicheId&&((fiches.find(f=>f.id===rapportFicheId)||{}).type_materiel===TYPE_CHEMINEE?<PageRapportCheminee ficheId={rapportFicheId} techs={techs} statutChantier={(fiches.find(f=>f.id===rapportFicheId)||{}).statut_chantier} onStatutChange={onStatutChange} onRetour={()=>setRapportFicheId(null)}/>:<PageRapport ficheId={rapportFicheId} typeMateriel={(fiches.find(f=>f.id===rapportFicheId)||{}).type_materiel||"Moteur"} statutChantier={(fiches.find(f=>f.id===rapportFicheId)||{}).statut_chantier} onStatutChange={onStatutChange} techs={techs} onRetour={()=>setRapportFicheId(null)}/>)}
    {page==="suivi"&&(admin
      ?<PageMateriel pieces={pieces} setPieces={setPieces} demandesMat={demandesMat} onDemandeMateriel={()=>ouvrirDemande("suivi")} fiches={fiches} onFicheUpdated={onFicheUpdated} infos={infosPieces}/>
      :<PageMesDemandes techs={techs} sessionTech={sessionTech} onDemandeMateriel={()=>ouvrirDemande("suivi")} pieces={pieces} fiches={fiches}/>)}
    {page==="chantier"&&<EcritureAtelier><PageChantier fiches={fiches} techs={techs} clients={clients} onAddClient={onAddClient} categories={categories} sessionTech={sessionTech} onOuvrirAtelier={ouvrirAtelierDepuisChantier} onMaterielMaj={demandesMat.recharger}/></EcritureAtelier>}
    {page==="stockage"&&<PageStockage fiches={fiches} archivage={archivage} admin={admin} onRetour={()=>setPage("accueil")}/>}
    {page==="commandes"&&SUIVI_COMMANDES&&<PageCommandes fiches={fiches} onOuvrirFiche={f=>{setFicheOuverte(f);setPage("fiche");}} onResume={setCommandesResume} demandesMat={demandesMat} vueInitiale={vueCommandesInit} onVueConsommee={()=>setVueCommandesInit(null)} onDemandeMateriel={()=>ouvrirDemande("commandes")}/>}
    {page==="demande"&&(demandesMat.disponible===false
      ?<PageActivationMateriel onRetour={()=>setPage(origineDemande)} onVerifier={demandesMat.recharger}/>
      :<PageDemandeMateriel techs={techs} sessionTech={sessionTech} onRetour={()=>setPage(origineDemande)} onVoirCommandes={voirMaterielCommandes} onEnvoyee={demandesMat.recharger}/>)}
    {page==="stock"&&<PageStockRail techs={techs} sessionTech={sessionTech} admin={admin} clients={clients}/>}
    {page==="nonconformites"&&role!=="maintenance"&&<PageNonConformites moi={moi} admin={admin} personnes={personnes} Dictee={BoutonDictee} appendTexte={appendTexte}/>}
    {page==="clients"&&(admin||commercial)&&<PageClients clients={clients} fiches={fiches} suivi={suivi} onOuvrirFiche={fi=>ouvrirFicheDepuis(fi,"clients")}/>}
    {page==="devis"&&commercial&&<PageSuiviClients onOuvrirFiche={fi=>ouvrirFicheDepuis(fi,"devis")} onOuvrirClient={nom=>ouvrirClient(nom,setPage)} suivi={suivi} fiches={fiches} clients={clients} par={sessionTech||nomCourt(moi)} champClient={(valeur,onChange)=><ChampClient valeur={valeur} onChange={onChange} clients={clients} onAddClient={onAddClient}/>}/>}
    {page==="calendrier"&&<PageCalendrier admin={admin} sessionTech={sessionTech||nomCourt(moi)} champClient={(valeur,onChange)=><ChampClient valeur={valeur} onChange={onChange} clients={clients} onAddClient={onAddClient}/>}/>}
    {page==="cheminees"&&<PageSuiviCheminees admin={admin} par={sessionTech||nomCourt(moi)} onOuvrirFiche={fi=>ouvrirFicheDepuis(fi,"cheminees")}/>}
    {page==="courroies"&&!commercial&&role!=="maintenance"&&<PageTensionCourroie admin={admin} par={sessionTech||nomCourt(moi)} clients={clients} champClient={(valeur,onChange)=><ChampClient valeur={valeur} onChange={onChange} clients={clients} onAddClient={onAddClient}/>}/>}
    {page==="heures"&&(admin||commercial)&&<PageHeures/>}
    {page==="stats"&&admin&&<PageStats fiches={fiches} pieces={pieces}/>}
    {page==="acces"&&admin&&<PageAcces personnes={personnes} techs={techs} moi={moi} onEnregistre={l=>setPersonnes(l)} onRetour={()=>setPage("dashboard")}/>}
  </div></LectureCtx.Provider></PersonneCtx.Provider>);
}

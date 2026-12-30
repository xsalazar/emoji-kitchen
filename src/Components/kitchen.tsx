import ArrowBack from "@mui/icons-material/ArrowBack";
import ContentCopy from "@mui/icons-material/ContentCopy";
import Download from "@mui/icons-material/Download";
import { Button } from "@mui/material";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Container from "@mui/material/Container";
import Fab from "@mui/material/Fab";
import Fade from "@mui/material/Fade";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import ImageList from "@mui/material/ImageList";
import ImageListItem, {
  imageListItemClasses,
} from "@mui/material/ImageListItem";
import Menu from "@mui/material/Menu";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import saveAs from "file-saver";
import JSZip from "jszip";
import React, { useEffect, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import LeftEmojiList from "./left-emoji-list.js";
import MobileEmojiList from "./mobile-emoji-list.js";
import RightEmojiList from "./right-emoji-list.js";
import Search from "./search.js";
import { MouseCoordinates } from "./types.js";
import {
  getEmojiData,
  getNotoEmojiUrl,
  getSupportedEmoji,
  loadMetadata,
} from "./utils.js";

export default function Kitchen() {
  // Metadata loaded gate (lazy-loaded to keep initial bundle small)
  const [metadataReady, setMetadataReady] = useState(false);
  const [metadataError, setMetadataError] = useState<Error | null>(null);

  // Selection helpers
  var [selectedLeftEmoji, setSelectedLeftEmoji] = useState("");
  var [selectedRightEmoji, setSelectedRightEmoji] = useState("");
  const returnFocus = React.useRef("");

  // Mobile helpers
  const [leftEmojiSelected, setLeftEmojiSelected] = useState(true);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(
    window.innerHeight <= 512,
  );
  const [selectedMode, setSelectedMode] = useState("combine");
  const [combinationCopied, setCombinationCopied] = useState(false);

  // Downloading helpers
  const [bulkDownloadMenu, setBulkDownloadMenu] = useState<
    MouseCoordinates | undefined
  >();
  const [isBulkDownloading, setIsBulkDownloading] = useState(false);

  // Search results helpers
  const [leftSearchResults, setLeftSearchResults] = useState<Array<string>>([]);
  const [rightSearchResults, setRightSearchResults] = useState<Array<string>>(
    [],
  );
  const [mobileSearchResults, setMobileSearchResults] = useState<Array<string>>(
    [],
  );

  // Search terms helpers
  const [leftUuid, setLeftUuid] = useState<string>(uuidv4());
  const [rightUuid, setRightUuid] = useState<string>(uuidv4());
  const [mobileUuid, setMobileUuid] = useState<string>(uuidv4());

  // Lazy-load metadata so the large JSON is not in the initial bundle
  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        await loadMetadata();
        setMetadataReady(true);
      } catch (e) {
        setMetadataReady(false);
        setMetadataError(e instanceof Error ? e : new Error(String(e)));
      }
    };

    fetchMetadata();
  }, []);

  /**
   * 📱 Mobile handler to naively detect if we're on a phone or not
   */
  function handleWindowWidthChange() {
    window.innerWidth <= 768 ? setIsMobile(true) : setIsMobile(false);
  }
  useEffect(() => {
    window.addEventListener("resize", handleWindowWidthChange);
    return () => {
      window.removeEventListener("resize", handleWindowWidthChange);
    };
  }, []);

  /**
   * 📱 Mobile handler to naively detect if we're on a phone or not
   */
  function handleWindowHeightChange() {
    window.innerHeight <= 512
      ? setIsKeyboardOpen(true)
      : setIsKeyboardOpen(false);
  }
  useEffect(() => {
    window.addEventListener("resize", handleWindowHeightChange);
    return () => {
      window.removeEventListener("resize", handleWindowHeightChange);
    };
  }, []);

  /**
   * 📱 Mobile handler to set a random combination on load (after metadata is ready)
   */
  useEffect(() => {
    // Wait until we have the metadata available
    if (!metadataReady) {
      return;
    }

    if (isMobile) {
      handleFullEmojiRandomize();
    }
  }, [isMobile, metadataReady]);

  /**
   * 📱 Mobile handler to reset state when resizing window smaller to trigger mobile view
   */
  useEffect(() => {
    // Wait until we have the metadata available
    if (!metadataReady) {
      return;
    }

    // Leaving mobile view should always be a subset of desktop functionality
    if (!isMobile) {
      return;
    }

    if (selectedLeftEmoji === "" && selectedRightEmoji !== "") {
      handleLeftEmojiRandomize();
    } else if (selectedLeftEmoji !== "" && selectedRightEmoji === "") {
      handleRightEmojiRandomize();
    } else if (selectedLeftEmoji === "" && selectedRightEmoji === "") {
      handleFullEmojiRandomize();
    }
  }, [isMobile, metadataReady]);

  /**
   * 🖨️ Handler to show the little chip when copying a combination on mobile from the browse tab
   */
  useEffect(() => {
    if (combinationCopied) {
      setTimeout(() => {
        setCombinationCopied(false);
      }, 1000);
    }
  }, [combinationCopied]);

  /**
   * 👈 Handler when an emoji is selected from the left-hand list
   */
  const handleLeftEmojiClicked = (clickedEmoji: string) => {
    if (isMobile) {
      // Don't allow columns unselect on mobile
      if (selectedLeftEmoji !== clickedEmoji) {
        setSelectedLeftEmoji(clickedEmoji);
      }
    } else {
      // If we're unsetting the left column, clear the right column too
      if (selectedLeftEmoji === clickedEmoji) {
        setSelectedLeftEmoji("");
        setSelectedRightEmoji("");
      }
      // Else we clicked another left emoji while both are selected, set the left column as selected and clear right column
      else if (selectedRightEmoji !== "") {
        setSelectedLeftEmoji(clickedEmoji);
        setSelectedRightEmoji("");
      } else {
        setSelectedLeftEmoji(clickedEmoji);
      }
    }
  };

  /**
   * 🎲 Handler when left-hand randomize button clicked
   */
  const handleLeftEmojiRandomize = () => {
    if (isMobile) {
      // On mobile, use the right emoji as a base and select a random left emoji from the supported list
      const data = getEmojiData(selectedRightEmoji);
      const possibleLeftEmoji = Object.keys(data.combinations).filter(
        (codepoint) => codepoint !== selectedLeftEmoji, // Don't randomly choose the same left emoji
      );

      const randomLeftEmoji =
        possibleLeftEmoji[Math.floor(Math.random() * possibleLeftEmoji.length)];

      setSelectedLeftEmoji(randomLeftEmoji);
      setLeftEmojiSelected(true); // If you click random on the left emoji, select that one
    } else {
      // Since we're selecting a new left emoji, clear out the right emoji
      var possibleEmoji: Array<string>;

      // Pick a random emoji from all possible emoji
      possibleEmoji = getSupportedEmoji().filter(
        (codepoint) => codepoint !== selectedLeftEmoji,
      );

      const randomEmoji =
        possibleEmoji[Math.floor(Math.random() * possibleEmoji.length)];
      setSelectedLeftEmoji(randomEmoji);
      setSelectedRightEmoji("");
    }
  };

  /**
   * 👉 Handler when an emoji is selected from the right-hand list
   */
  const handleRightEmojiClicked = (clickedEmoji: string) => {
    if (isMobile) {
      // Don't allow column unselect on mobile
      if (selectedRightEmoji !== clickedEmoji) {
        setSelectedRightEmoji(clickedEmoji);
      }
    } else {
      setSelectedRightEmoji(
        clickedEmoji === selectedRightEmoji ? "" : clickedEmoji,
      );
    }
  };

  const backToCombinations = () => {
    returnFocus.current = selectedRightEmoji;
    setSelectedRightEmoji("");
  };

  /**
   * 🎲 Handle right-hand randomize button clicked
   */
  const handleRightEmojiRandomize = () => {
    const data = getEmojiData(selectedLeftEmoji);
    const possibleEmoji = Object.keys(data.combinations).filter(
      (codepoint) => codepoint !== selectedRightEmoji, // Don't randomly choose the same right emoji
    );

    const randomEmoji =
      possibleEmoji[Math.floor(Math.random() * possibleEmoji.length)];

    setSelectedRightEmoji(randomEmoji);

    if (isMobile) {
      setLeftEmojiSelected(false);
    }
  };

  /**
   * 🎲 Handle full randomize button clicked
   */
  const handleFullEmojiRandomize = () => {
    const knownSupportedEmoji = getSupportedEmoji();
    const randomLeftEmoji =
      knownSupportedEmoji[
        Math.floor(Math.random() * knownSupportedEmoji.length)
      ];

    const data = getEmojiData(randomLeftEmoji);
    const possibleRightEmoji = Object.keys(data.combinations).filter(
      (codepoint) => codepoint !== randomLeftEmoji,
    );

    const randomRightEmoji =
      possibleRightEmoji[Math.floor(Math.random() * possibleRightEmoji.length)];

    setSelectedLeftEmoji(randomLeftEmoji);
    setSelectedRightEmoji(randomRightEmoji);

    if (isMobile) {
      setMobileSearchResults([]);
      setMobileUuid(uuidv4());
    } else {
      setLeftSearchResults([]);
      setLeftUuid(uuidv4());
      setRightSearchResults([]);
      setRightUuid(uuidv4());
    }
  };

  /**
   * 💭 Helper function to open the bulk download menu
   */
  const handleBulkImageDownloadMenuOpen = (event: React.MouseEvent) => {
    event.preventDefault();
    setBulkDownloadMenu(
      bulkDownloadMenu === undefined
        ? {
            mouseX: event.clientX - 2,
            mouseY: event.clientY - 4,
          }
        : undefined,
    );
  };

  /**
   * 💾 Handle bulk combination downloads
   */
  const handleBulkImageDownload = async () => {
    try {
      // See: https://github.com/Stuk/jszip/issues/369
      // See: https://github.com/Stuk/jszip/issues/690
      const currentDate = new Date();
      const dateWithOffset = new Date(
        currentDate.getTime() - currentDate.getTimezoneOffset() * 60000,
      );
      (JSZip as any).defaults.date = dateWithOffset;

      const zip = new JSZip();
      const data = getEmojiData(selectedLeftEmoji);
      const photoZip = zip.folder(data.alt)!;

      setIsBulkDownloading(true);

      const combinations = Object.values(data.combinations)
        .flat()
        .filter((c) => c.isLatest);
      for (var i = 0; i < combinations.length; i++) {
        const combination = combinations[i];
        const image = await fetch(combination.gStaticUrl);
        const imageBlob = await image.blob();
        photoZip.file(`${combination.alt}.png`, imageBlob);
      }

      const archive = await zip.generateAsync({ type: "blob" });
      saveAs(archive, data.alt);

      setBulkDownloadMenu(undefined);
      setIsBulkDownloading(false);
    } catch (e) {
      setBulkDownloadMenu(undefined);
      setIsBulkDownloading(false);
    }
  };

  /**
   * 💾 Handle single combination downloads
   */
  const handleImageDownload = () => {
    var combination = getEmojiData(selectedLeftEmoji).combinations[
      selectedRightEmoji
    ].filter((c) => c.isLatest)[0];

    saveAs(combination.gStaticUrl, `${combination.alt}.png`);
  };

  /**
   * 💾 Handle single image copy-to-clipboard
   */
  const handleImageCopy = async (url?: string) => {
    if (!url) {
      url = getEmojiData(selectedLeftEmoji).combinations[
        selectedRightEmoji
      ].filter((c) => c.isLatest)[0].gStaticUrl;
    } else {
      setCombinationCopied(true);
    }

    const fetchImage = async () => {
      const image = await fetch(url);
      return await image.blob();
    };

    navigator.clipboard
      .write([
        new ClipboardItem({
          "image/png": fetchImage(),
        }),
      ])
      .then(function () {})
      .catch(function (error) {
        console.log(error);
      });
  };

  // If we have an error, show that first
  if (metadataError) {
    return (
      <Container
        maxWidth="sm"
        sx={{
          flexGrow: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "50vh",
        }}
      >
        <Typography color="error" gutterBottom>
          Failed to load emoji data 🙈
        </Typography>
        <Typography variant="body2" color="textSecondary">
          {metadataError ? metadataError.message : "We'll be right back"}
        </Typography>
      </Container>
    );
  }

  // If we're still loading the metadata, show the loader
  if (!metadataReady) {
    return (
      <Container
        maxWidth="xl"
        sx={{
          flexGrow: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "50vh",
        }}
      >
        <Typography variant="body1" gutterBottom color="textSecondary">
          Loading emoji data...
        </Typography>
        <CircularProgress size={32} />
      </Container>
    );
  }

  // See: https://caniuse.com/async-clipboard
  const hasClipboardSupport =
    typeof navigator.clipboard?.write === "function" &&
    typeof ClipboardItem !== "undefined";
  var middleList;
  var combination;
  var showOneCombo = false;

  // Middle list logic (could be better)
  if (isMobile) {
    if (selectedLeftEmoji === "" || selectedRightEmoji === "") {
      middleList = <div></div>;
    } else if (selectedMode === "combine") {
      showOneCombo = true;

      // First figure out what your "base" should be
      var baseEmoji = leftEmojiSelected
        ? selectedLeftEmoji
        : selectedRightEmoji;
      var otherEmoji = leftEmojiSelected
        ? selectedRightEmoji
        : selectedLeftEmoji;

      // Get the possible combinations for that base
      var combinations = getEmojiData(baseEmoji).combinations;

      // If we're switching out of the browse mode, the resulting leftover combination may no longer be valid
      // If so, generate a random pair and set the "other" appropriately
      if (!Object.keys(combinations).includes(otherEmoji)) {
        var possibleEmoji = Object.keys(combinations);
        var otherEmoji =
          possibleEmoji[Math.floor(Math.random() * possibleEmoji.length)];

        // Reset the "other" to a random valid combo
        if (leftEmojiSelected) {
          setSelectedRightEmoji(otherEmoji);
        } else {
          setSelectedLeftEmoji(otherEmoji);
        }
      }

      combination = combinations[otherEmoji].filter((c) => c.isLatest)[0];

      middleList = (
        <ImageListItem>
          <img alt={combination.alt} src={combination.gStaticUrl} />
        </ImageListItem>
      );
    } else {
      // Browse combination browser on mobile
      var baseEmoji = leftEmojiSelected
        ? selectedLeftEmoji
        : selectedRightEmoji;
      middleList = Object.values(getEmojiData(baseEmoji).combinations)
        .flat()
        .filter((combination) => combination.isLatest)
        .sort((c1, c2) => c1.gBoardOrder - c2.gBoardOrder)
        .map((combination) => {
          return (
            <ButtonBase
              key={combination.alt}
              onClick={(_) => handleImageCopy(combination.gStaticUrl)}
              sx={{
                p: 0.5,
                borderRadius: 2,
                "&:hover": {
                  backgroundColor: (theme) => {
                    return theme.palette.action.hover;
                  },
                },
              }}
            >
              <ImageListItem>
                <img
                  loading="lazy"
                  width="256px"
                  height="256px"
                  alt={combination.alt}
                  src={combination.gStaticUrl}
                />
              </ImageListItem>
            </ButtonBase>
          );
        });
    }
  } else {
    // Neither are selected, show left list, empty middle list, and disable right list
    if (selectedLeftEmoji === "" && selectedRightEmoji === "") {
      middleList = <div></div>;
    }
    // Left emoji is selected, but not right, show the full list of combinations
    else if (selectedLeftEmoji !== "" && selectedRightEmoji === "") {
      // The image's stored left/right order can be reversed from the user's.
      middleList = Object.entries(getEmojiData(selectedLeftEmoji).combinations)
        .flatMap(([other, versions]) => {
          const combination = versions.find((c) => c.isLatest);
          return combination ? [{ other, combination }] : [];
        })
        .sort((a, b) => a.combination.gBoardOrder - b.combination.gBoardOrder)
        .map(({ other, combination }) => {
          return (
            <ImageListItem
              component={ButtonBase}
              key={other}
              aria-label={`Preview ${combination.alt}`}
              onClick={() => handleRightEmojiClicked(other)}
              ref={(button: HTMLButtonElement | null) => {
                if (button && returnFocus.current === other) {
                  returnFocus.current = "";
                  button.focus();
                }
              }}
              sx={{
                borderRadius: 2,
                "&:hover, &:focus-visible": { bgcolor: "action.hover" },
                "&:focus-visible": { outline: "2px solid", outlineOffset: -2 },
              }}
            >
              <img
                loading="lazy"
                width="256px"
                height="256px"
                alt={combination.alt}
                src={combination.gStaticUrl}
              />
            </ImageListItem>
          );
        });
    }
    // Both are selected, show the single combo
    else {
      showOneCombo = true;
      combination = getEmojiData(selectedLeftEmoji).combinations[
        selectedRightEmoji
      ].filter((c) => c.isLatest)[0];

      middleList = (
        <ImageListItem>
          <img alt={combination.alt} src={combination.gStaticUrl} />
        </ImageListItem>
      );
    }
  }

  // Render mobile view
  if (isMobile) {
    return (
      <Container
        maxWidth="xl"
        sx={{
          flexGrow: "1",
          display: "flex",
          flexDirection: "column",
          overflowY: "auto",
          mt: 1,
          position: "relative",
          height: "100dvh",
          minWidth: "320px",
        }}
      >
        {/* Entire Emoji Column */}
        <Box
          sx={{
            overflowY: "auto",
            flexGrow: "1",
            width: "100%",
          }}
        >
          {/* Top Section */}
          <Paper
            hidden={isKeyboardOpen}
            sx={{
              position: "sticky",
              top: 3,
              zIndex: 2,
              mx: 1.5,
              mb: 1,
              p: "16px",
              justifyContent: "center",
            }}
          >
            <Stack
              direction="column"
              spacing={1}
              sx={{
                alignItems: "center",
              }}
            >
              {/* Mode switcher */}
              <ToggleButtonGroup
                color="primary"
                exclusive
                onChange={(_, value) => setSelectedMode(value)}
                size="small"
                value={selectedMode}
              >
                <ToggleButton value="combine">Combine</ToggleButton>
                <ToggleButton value="browse">Browse</ToggleButton>
              </ToggleButtonGroup>

              {selectedMode === "combine" ? (
                <Grid container columns={14} spacing={2}>
                  {/* Left Emoji */}
                  <Grid size={4}>
                    <Stack direction="column">
                      <Paper
                        elevation={0}
                        onClick={() => setLeftEmojiSelected(true)}
                        sx={{
                          display: "flex",
                          flexDirection: "column",
                          flexShrink: 0,
                          marginBottom: "4px",
                          backgroundColor: (theme) =>
                            leftEmojiSelected
                              ? theme.palette.action.selected
                              : theme.palette.background.default,
                          "&:hover": {
                            backgroundColor: (theme) =>
                              theme.palette.action.hover,
                          },
                        }}
                      >
                        {selectedLeftEmoji !== "" ? (
                          <img
                            style={{
                              aspectRatio: 1,
                              padding: "8px",
                            }}
                            loading="lazy"
                            alt={getEmojiData(selectedLeftEmoji).alt}
                            src={getNotoEmojiUrl(
                              getEmojiData(selectedLeftEmoji).emojiCodepoint,
                            )}
                          />
                        ) : null}
                      </Paper>
                      <IconButton
                        onClick={handleLeftEmojiRandomize}
                        sx={{
                          width: "fit-content",
                          marginX: "auto",
                        }}
                      >
                        <Typography
                          sx={{
                            textAlign: "center",
                            fontFamily:
                              "Noto Emoji, Apple Color Emoji, sans-serif",
                            height: "24px",
                            width: "24px",
                          }}
                        >
                          🎲
                        </Typography>
                      </IconButton>
                    </Stack>
                  </Grid>

                  {/* Plus sign */}
                  <Grid
                    size={1}
                    sx={{
                      alignItems: "center",
                      display: "flex",
                      justifyContent: "center",
                      paddingBottom: "45px",
                      textAlign: "center",
                    }}
                  >
                    <Typography>+</Typography>
                  </Grid>

                  {/* Right Emoji */}
                  <Grid size={4}>
                    <Stack
                      direction="column"
                      sx={{
                        justifyContent: "center",
                      }}
                    >
                      <Paper
                        elevation={0}
                        onClick={() => setLeftEmojiSelected(false)}
                        sx={{
                          display: "flex",
                          flexDirection: "column",
                          marginBottom: "4px",
                          backgroundColor: (theme) =>
                            leftEmojiSelected
                              ? theme.palette.background.default
                              : theme.palette.action.selected,
                          "&:hover": {
                            backgroundColor: (theme) =>
                              theme.palette.action.hover,
                          },
                        }}
                      >
                        {selectedRightEmoji !== "" ? (
                          <img
                            style={{
                              aspectRatio: 1,
                              padding: "8px",
                            }}
                            loading="lazy"
                            alt={getEmojiData(selectedRightEmoji).alt}
                            src={getNotoEmojiUrl(
                              getEmojiData(selectedRightEmoji).emojiCodepoint,
                            )}
                          />
                        ) : null}
                      </Paper>
                      <IconButton
                        onClick={handleRightEmojiRandomize}
                        sx={{
                          width: "fit-content",
                          marginX: "auto",
                        }}
                      >
                        <Typography
                          sx={{
                            textAlign: "center",
                            fontFamily:
                              "Noto Emoji, Apple Color Emoji, sans-serif",
                            height: "24px",
                            width: "24px",
                          }}
                        >
                          🎲
                        </Typography>
                      </IconButton>
                    </Stack>
                  </Grid>

                  {/* Equal sign */}
                  <Grid
                    size={1}
                    sx={{
                      alignItems: "center",
                      display: "flex",
                      justifyContent: "center",
                      paddingBottom: "45px",
                      textAlign: "center",
                    }}
                  >
                    <Typography>=</Typography>
                  </Grid>

                  {/* Result */}
                  <Grid size={4}>
                    <Stack
                      direction="column"
                      sx={{
                        justifyContent: "center",
                      }}
                    >
                      <Paper
                        elevation={0}
                        sx={{
                          display: "flex",
                          flexDirection: "column",
                          marginBottom: "4px",
                        }}
                      >
                        {showOneCombo ? (
                          <div style={{ display: "flex", padding: "8px" }}>
                            <img
                              style={{
                                aspectRatio: 1,
                                maxHeight: "100%",
                                width: "100%",
                              }}
                              loading="lazy"
                              alt={combination!.alt}
                              src={combination!.gStaticUrl}
                            />
                          </div>
                        ) : null}
                      </Paper>
                      <IconButton
                        onClick={(_) => handleImageCopy()}
                        sx={{
                          height: "40px",
                          width: "40px",
                          marginX: "auto",
                        }}
                      >
                        <ContentCopy fontSize="small" />
                      </IconButton>
                    </Stack>
                  </Grid>
                </Grid>
              ) : (
                <ImageList cols={4} sx={{ height: "300px", width: "auto" }}>
                  {middleList}
                </ImageList>
              )}

              <Fade in={combinationCopied} timeout={250}>
                <Chip
                  sx={{ position: "absolute", bottom: 20 }}
                  label="Copied"
                  size="small"
                  color="primary"
                />
              </Fade>
            </Stack>
          </Paper>

          {/* Search */}
          <Search
            isMobile={isMobile}
            setSearchResults={setMobileSearchResults}
            uuid={mobileUuid}
          />

          {/* Emoji List */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "repeat(8, 1fr)",
                sm: "repeat(8, 1fr)",
                md: "repeat(8, 1fr)",
                lg: "repeat(9, 1fr)",
                xl: "repeat(10, 1fr)",
              },
              [`& .${imageListItemClasses.root}`]: {
                display: "flex",
              },
            }}
          >
            <MobileEmojiList
              handleEmojiClicked={
                leftEmojiSelected
                  ? handleLeftEmojiClicked
                  : handleRightEmojiClicked
              }
              searchResults={mobileSearchResults}
              selectedEmoji={
                leftEmojiSelected ? selectedLeftEmoji : selectedRightEmoji
              }
              selectedOtherEmoji={
                leftEmojiSelected ? selectedRightEmoji : selectedLeftEmoji
              }
              selectedMode={selectedMode}
            />
          </Box>

          {/* Full randomizer */}
          <Fab
            color="primary"
            onClick={handleFullEmojiRandomize}
            sx={{
              position: "absolute",
              bottom: 20,
              right: "10%",
              zIndex: 1,
            }}
          >
            <Typography
              sx={{
                textAlign: "center",
                fontFamily: "Noto Emoji, Apple Color Emoji, sans-serif",
                height: "24px",
              }}
            >
              🎲
            </Typography>
          </Fab>
        </Box>
      </Container>
    );
  }

  // Render desktop view
  return (
    <Container
      maxWidth="xl"
      sx={{
        flexGrow: "1",
        display: "flex",
        flexDirection: "row",
        overflowY: "auto",
        mt: 1,
        position: "relative",
      }}
    >
      {/* Left Emoji Column */}
      <Box
        sx={{
          overflowY: "auto",
          justifyItems: "center",
          flexGrow: "1",
          width: "33%",
        }}
      >
        {/* Left Search */}
        <Search
          handleRandomize={handleLeftEmojiRandomize}
          isMobile={isMobile}
          selectedEmoji={selectedLeftEmoji}
          setSearchResults={setLeftSearchResults}
          uuid={leftUuid}
        />

        {/* Left Emoji List */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "repeat(3, 1fr)",
              sm: "repeat(5, 1fr)",
              md: "repeat(7, 1fr)",
              lg: "repeat(9, 1fr)",
              xl: "repeat(10, 1fr)",
            },
            [`& .${imageListItemClasses.root}`]: {
              display: "flex",
            },
          }}
        >
          <LeftEmojiList
            handleBulkImageDownloadMenuOpen={handleBulkImageDownloadMenuOpen}
            handleLeftEmojiClicked={handleLeftEmojiClicked}
            leftSearchResults={leftSearchResults}
            selectedLeftEmoji={selectedLeftEmoji}
          />
        </Box>

        {/* Bulk Download Menu */}
        {selectedLeftEmoji !== "" ? (
          <Menu
            open={bulkDownloadMenu !== undefined}
            onClose={() => setBulkDownloadMenu(undefined)}
            anchorReference="anchorPosition"
            anchorPosition={
              bulkDownloadMenu !== undefined
                ? {
                    top: bulkDownloadMenu.mouseY,
                    left: bulkDownloadMenu.mouseX,
                  }
                : undefined
            }
          >
            <Button
              loading={isBulkDownloading}
              loadingPosition="start"
              onClick={handleBulkImageDownload}
              startIcon={<Download fontSize="small" />}
              sx={{ mx: 1 }}
            >
              Bulk Download
            </Button>
          </Menu>
        ) : undefined}
      </Box>

      {/* Middle Emoji Column */}
      <Fab
        color="primary"
        onClick={handleFullEmojiRandomize}
        sx={{
          position: "absolute",
          bottom: 20,
          right: "35%",
          zIndex: 1,
        }}
      >
        <Typography
          sx={{
            textAlign: "center",
            fontFamily: "Noto Emoji, Apple Color Emoji, sans-serif",
            height: "24px",
          }}
        >
          🎲
        </Typography>
      </Fab>
      <Box
        sx={{
          mx: 3,
          overflowY: "auto",
          justifyItems: "center",
          flexGrow: "1",
          width: "33%",
          position: "relative",
          display: showOneCombo ? "flex" : null,
          alignItems: showOneCombo ? "safe center" : null,
        }}
        onKeyDown={(event) => {
          if (showOneCombo && event.key === "Escape") {
            backToCombinations();
          }
        }}
      >
        <Box
          sx={{
            display: "grid",
            width: "100%",
            // Leave room for the floating randomize button below the last row.
            pb: 10,
            gridTemplateColumns: {
              xs: "repeat(1, 1fr)",
              sm: showOneCombo ? "repeat(1, 1fr)" : "repeat(2, 1fr)",
              md: showOneCombo ? "repeat(1, 1fr)" : "repeat(3, 1fr)",
            },
            [`& .${imageListItemClasses.root}`]: {
              display: "flex",
            },
          }}
        >
          {showOneCombo && (
            <Button
              autoFocus
              color="inherit"
              size="small"
              startIcon={<ArrowBack />}
              onClick={backToCombinations}
              sx={{ justifySelf: "center", mb: 1 }}
            >
              Back to combinations
            </Button>
          )}
          {middleList}
          {showOneCombo && (
            <Stack
              direction="row"
              sx={{ justifyContent: "center", flexWrap: "wrap", gap: 1, pt: 2 }}
            >
              {hasClipboardSupport && (
                <Button
                  variant="outlined"
                  color="inherit"
                  size="small"
                  startIcon={<ContentCopy />}
                  onClick={() => handleImageCopy()}
                >
                  Copy
                </Button>
              )}
              <Button
                variant="outlined"
                color="inherit"
                size="small"
                startIcon={<Download />}
                onClick={handleImageDownload}
              >
                Download
              </Button>
            </Stack>
          )}
        </Box>
      </Box>

      {/* Right Emoji Column */}
      <Box
        sx={{
          overflowY: "auto",
          justifyItems: "center",
          flexGrow: "1",
          width: "33%",
        }}
      >
        {/* Right Search */}
        <Search
          disabled={selectedLeftEmoji === ""}
          handleRandomize={handleRightEmojiRandomize}
          isMobile={isMobile}
          selectedEmoji={selectedRightEmoji}
          setSearchResults={setRightSearchResults}
          uuid={rightUuid}
        />

        {/* Right Emoji List */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "repeat(3, 1fr)",
              sm: "repeat(5, 1fr)",
              md: "repeat(7, 1fr)",
              lg: "repeat(9, 1fr)",
              xl: "repeat(10, 1fr)",
            },
            [`& .${imageListItemClasses.root}`]: {
              display: "flex",
            },
          }}
        >
          <RightEmojiList
            handleRightEmojiClicked={handleRightEmojiClicked}
            rightSearchResults={rightSearchResults}
            selectedLeftEmoji={selectedLeftEmoji}
            selectedRightEmoji={selectedRightEmoji}
          />
        </Box>
      </Box>
    </Container>
  );
}

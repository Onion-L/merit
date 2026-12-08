//! The app's own Rust: the system's save panel, where an export goes.
//!
//! TSX makes the files and hands them here by name and bytes. The user picks
//! where the first goes in the platform's save dialog (macOS's
//! `NSSavePanel`); the rest of a set — the pages of a PNG export — are
//! written beside it under their own names, numbered apart from what is
//! already there. A cancelled dialog writes nothing.

use std::path::{Path, PathBuf};

use nsh_core::file_dialog::{FileFilter, SaveDialog};
use nsh_core::prelude::*;

/// A file to save: the name the dialog suggests, and its bytes.
#[derive(JsObject)]
pub struct SaveFile {
    /// Its name, with the extension the dialog offers.
    pub name: String,
    /// Its bytes.
    pub bytes: Vec<u8>,
}

/// What became of the save dialog and the files.
#[derive(JsObject)]
pub struct SavedFiles {
    /// Whether the user cancelled: nothing was written.
    pub cancelled: bool,
    /// Where each file was written, in the order given.
    pub paths: Vec<String>,
}

/// The system's save panel.
#[module]
pub struct SavePanel;

#[module]
impl SavePanel {
    /// Shows the system's save dialog for `files`, the first suggesting its name, and writes them where the user chose. A set's other files go beside the first under their own names, numbered apart from files already there. Resolves with where they went; cancelled writes nothing.
    pub async fn save(
        title: String,
        button_label: String,
        files: Vec<SaveFile>,
    ) -> Result<SavedFiles, String> {
        let first = files
            .first()
            .ok_or_else(|| "There is no file to save.".to_string())?;
        let mut dialog = SaveDialog::new().file_name(first.name.clone());
        if !title.is_empty() {
            dialog = dialog.title(title);
        }
        if !button_label.is_empty() {
            dialog = dialog.button_label(button_label);
        }
        if let Some(filter) = filter_for(&first.name) {
            dialog = dialog.filter(filter);
        }
        let Some(path) = pick_save_path(dialog).await? else {
            return Ok(SavedFiles {
                cancelled: true,
                paths: Vec::new(),
            });
        };
        let directory = path
            .parent()
            .ok_or_else(|| format!("{} has no folder to save into.", path.display()))?;
        let mut paths = Vec::with_capacity(files.len());
        for (index, file) in files.iter().enumerate() {
            let target = if index == 0 {
                path.clone()
            } else {
                unique(directory.join(&file.name))
            };
            std::fs::write(&target, &file.bytes)
                .map_err(|error| format!("{} could not be written: {error}", target.display()))?;
            paths.push(target.to_string_lossy().into_owned());
        }
        Ok(SavedFiles {
            cancelled: false,
            paths,
        })
    }
}

/// The file type the dialog offers for `name`, by its extension.
fn filter_for(name: &str) -> Option<FileFilter> {
    let extension = Path::new(name).extension()?.to_str()?.to_lowercase();
    Some(FileFilter::new(extension.to_uppercase(), [extension]))
}

/// `path`, or `path` with `2`, `3`, ... after its stem while a file is there.
fn unique(path: PathBuf) -> PathBuf {
    if !path.exists() {
        return path;
    }
    let parent = path.parent().unwrap_or_else(|| Path::new("")).to_path_buf();
    let stem = path
        .file_stem()
        .and_then(|stem| stem.to_str())
        .unwrap_or("file");
    let extension = path.extension().and_then(|extension| extension.to_str());
    for number in 2.. {
        let name = match extension {
            Some(extension) => format!("{stem} {number}.{extension}"),
            None => format!("{stem} {number}"),
        };
        let candidate = parent.join(name);
        if !candidate.exists() {
            return candidate;
        }
    }
    unreachable!("a number no file has is always found")
}

#[native_module("merit-native")]
fn native(registry: &mut Registry) {
    registry.module::<SavePanel>();
}

#[cfg(test)]
mod tests {
    use super::{filter_for, unique};
    use std::path::PathBuf;

    #[test]
    fn a_name_is_numbered_apart_from_one_already_there() {
        let directory = std::env::temp_dir().join(format!("merit-native-{}", std::process::id()));
        std::fs::create_dir_all(&directory).unwrap();
        let taken = directory.join("Resume 2.png");
        std::fs::write(&taken, b"one").unwrap();
        assert_eq!(unique(taken), directory.join("Resume 2 2.png"));
        assert_eq!(
            unique(directory.join("Resume 3.png")),
            directory.join("Resume 3.png")
        );
        std::fs::remove_dir_all(&directory).unwrap();
    }

    #[test]
    fn the_dialog_offers_the_files_extension() {
        let filter = filter_for("李响-Agent开发-UNSW.pdf").unwrap();
        assert_eq!(filter.name, "PDF");
        assert_eq!(filter.extensions, ["pdf"]);
        assert!(filter_for("Resume").is_none());
    }

    #[test]
    fn a_path_without_a_parent_is_kept() {
        assert_eq!(
            unique(PathBuf::from("Resume.pdf")),
            PathBuf::from("Resume.pdf")
        );
    }
}

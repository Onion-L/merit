import importlib.util
import os

app_path = os.path.abspath(defines["app_path"])
app_name = os.path.basename(app_path.rstrip("/"))
app_icon = os.path.join(app_path, "Contents/Resources/AppIcon.icns")
dmg_dir = os.path.abspath(defines["dmg_dir"])

format = "UDZO"
filesystem = "HFS+"

files = [app_path]
symlinks = {"Applications": "/Applications"}

if os.path.isfile(app_icon):
    if importlib.util.find_spec("Quartz") is not None:
        badge_icon = app_icon
    else:
        icon = app_icon

background = os.path.join(dmg_dir, "background.png")

default_view = "icon-view"
show_status_bar = False
show_tab_view = False
show_toolbar = False
show_pathbar = False
show_sidebar = False

window_rect = ((300, 220), (660, 428))
icon_size = 104
text_size = 13

icon_locations = {
    app_name: (194, 174),
    "Applications": (466, 174),
}

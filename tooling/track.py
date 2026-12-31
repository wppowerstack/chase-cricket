"""Offline only. Run in a temporary folder with inputs listed in DEVELOPMENT.md."""
import cv2
import numpy as np
import mediapipe as mp
from mediapipe.tasks.python import vision


def mask(frame, name, i, start):
    # Crops track a single player. Exclude the bowler and wicketkeeper.
    if name == "drive":
        frame[:, :192 + max(0, i-450)*5] = 80
    elif name == "pull":
        frame[:, :(202 if i < 101 else 226)] = 80
        frame[:, (445 if i < 100 else 415):] = 80
    else:
        j = i - start
        if name == "swb11":
            frame = cv2.flip(frame, 1)
            frame[:, :int(3.03*(46+.3*j))] = 90
            frame[int(3.03*(87+3.6*j)):] = 90
        else:
            frame[int(3.03*min(163,81+5*j)):] = 90
            frame[:, :67] = 90
            frame[:, 310:] = 90
            frame[:int(3.03*min(49,8+3*j))] = 90
    return frame


def track(model, name, path, start, end, x, y, w, h):
    video = cv2.VideoCapture(path)
    video.set(cv2.CAP_PROP_POS_FRAMES, start)
    points = np.zeros((end-start,33,3))
    for i in range(start,end):
        ok, frame = video.read()
        if not ok:
            raise RuntimeError(f"Missing frame {i} in {path}")
        crop = mask(frame[y:y+h, x:x+w].copy(), name, i, start)
        image = mp.Image(image_format=mp.ImageFormat.SRGB,
                         data=cv2.cvtColor(crop, cv2.COLOR_BGR2RGB))
        result = model.detect(image)
        if result.pose_landmarks:
            for k,p in enumerate(result.pose_landmarks[0]):
                points[i-start,k] = [p.x*w,p.y*h,p.visibility]
    video.release()
    np.save(name, points)


if __name__ == "__main__":
    opts = vision.PoseLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path="heavy.task"),
        min_pose_detection_confidence=.21, min_pose_presence_confidence=.2)
    with vision.PoseLandmarker.create_from_options(opts) as model:
        track(model,"drive","drive.webm",429,465,100,125,560,510)
        track(model,"pull","pull.webm",77,113,230,110,680,620)
        track(model,"swb10","sample0010.avi",19,37,440,105,400,500)
        track(model,"swb11","sample0011.avi",14,32,410,105,400,500)

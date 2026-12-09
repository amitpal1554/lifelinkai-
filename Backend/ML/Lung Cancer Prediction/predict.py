import os
import sys
import contextlib

os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"

model_path = os.path.join(os.path.dirname(__file__), "LCD.h5")
if not os.path.exists(model_path):
    print(f"Model file not found at {model_path}", file=sys.stderr)
    sys.exit(1)

with open(model_path, "rb") as model_file:
    if model_file.read(64).startswith(b"version https://git-lfs.github.com/spec/v1"):
        print(
            "Lung model is a Git LFS pointer. Run `git lfs pull` in a Git clone.",
            file=sys.stderr,
        )
        sys.exit(1)

import numpy as np
from tensorflow.keras.models import load_model
from tensorflow.keras.preprocessing import image
from tensorflow.keras.layers import Layer
from tensorflow.keras.saving import register_keras_serializable

@register_keras_serializable(package="Custom")
class CustomScaleLayer(Layer):
    """Compatibility layer used by some InceptionResNet exports."""

    def __init__(self, scale, **kwargs):
        # Older saves may pass unexpected kwargs
        kwargs.pop("name", None)
        super().__init__(**kwargs)
        self.scale = scale

    def call(self, inputs):
        if isinstance(inputs, (list, tuple)) and len(inputs) == 2:
            return inputs[0] + inputs[1] * self.scale
        return inputs * self.scale

    def get_config(self):
        config = super().get_config()
        config.update({"scale": self.scale})
        return config


try:
    model = load_model(
        model_path,
        custom_objects={"CustomScaleLayer": CustomScaleLayer},
        compile=False,
        safe_mode=False,
    )
except Exception as e:
    print(f"Error loading model: {e}")
    sys.exit(1)

IMAGE_SIZE = (256, 256)  # Updated image size
class_labels = [
    "squamous cell carcinoma",
    "large cell carcinoma",
    "normal",
    "adenocarcinoma",
]


def load_and_preprocess_image(img_path, target_size):
    try:
        img = image.load_img(img_path, target_size=target_size)
        img_array = image.img_to_array(img)
        img_array = np.expand_dims(img_array, axis=0)
        img_array /= 255.0
        return img_array
    except Exception as e:
        print(f"Error in loading and preprocessing image: {e}")
        sys.exit(1)


def predict_image_class(model, img_path, target_size):
    try:
        img = load_and_preprocess_image(img_path, target_size)

        # Suppress the progress bar and other logs from Keras
        with open(os.devnull, "w") as f, contextlib.redirect_stdout(
            f
        ), contextlib.redirect_stderr(f):
            predictions = model.predict(img, verbose=0)

        predicted_class = int(np.argmax(predictions[0]))
        predicted_label = class_labels[predicted_class]

        if predicted_label == "normal":
            return "non-cancerous"
        return "cancerous"

    except Exception as e:
        print(f"Error in predicting image class: {e}")
        sys.exit(1)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python predict.py <image_path>")
        sys.exit(1)

    img_path = sys.argv[1]
    if not os.path.exists(img_path):
        print(f"Image file not found at {img_path}")
        sys.exit(1)

    predicted_label = predict_image_class(model, img_path, IMAGE_SIZE)
    print(predicted_label)
